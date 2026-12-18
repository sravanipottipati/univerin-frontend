package com.univerin.printer

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import kotlin.math.ceil

/**
 * Draws the receipt as a picture with the phone's own fonts, so Telugu and the rupee
 * sign print correctly whatever character sets the printer has.
 *
 * Line types (from src/utils/receipt.js):
 *   {t:'text', text, size, bold, align, indent}   {t:'row', left, right, size, bold}
 *   {t:'box', text, size}   {t:'line'}   {t:'space', h}
 *   {t:'qr', rows: ['1011…', …], size}   size = largest width in dots
 */
internal object ReceiptRenderer {
  private const val GAP = 6
  private const val BAND_ROWS = 128

  private class Block(val height: Int, val draw: (Canvas, Float) -> Unit)

  fun render(linesJson: String, width: Int, margin: Int): Bitmap {
    val inner = width - 2 * margin
    val lines = JSONArray(linesJson)
    val blocks = (0 until lines.length()).map { block(lines.getJSONObject(it), inner) }
    val height = blocks.sumOf { it.height }.coerceAtLeast(1)
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    canvas.drawColor(Color.WHITE)
    canvas.translate(margin.toFloat(), 0f)
    var y = 0f
    for (b in blocks) {
      b.draw(canvas, y)
      y += b.height
    }
    return bitmap
  }

  private fun paint(line: JSONObject) = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
    color = Color.BLACK
    textSize = line.optDouble("size", 26.0).toFloat()
    typeface = if (line.optBoolean("bold")) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
  }

  private fun layout(text: String, paint: TextPaint, width: Int, align: String): StaticLayout {
    val alignment = when (align) {
      "center" -> Layout.Alignment.ALIGN_CENTER
      "right" -> Layout.Alignment.ALIGN_OPPOSITE
      else -> Layout.Alignment.ALIGN_NORMAL
    }
    return StaticLayout.Builder.obtain(text, 0, text.length, paint, width.coerceAtLeast(1))
      .setAlignment(alignment)
      .setIncludePad(false)
      .build()
  }

  private fun drawAt(canvas: Canvas, x: Float, y: Float, layout: StaticLayout) {
    canvas.save()
    canvas.translate(x, y)
    layout.draw(canvas)
    canvas.restore()
  }

  private fun block(line: JSONObject, width: Int): Block {
    when (line.optString("t")) {
      "space" -> return Block(line.optInt("h", 16)) { _, _ -> }
      "line" -> {
        val p = Paint().apply {
          color = Color.BLACK
          style = Paint.Style.STROKE
          strokeWidth = 2f
          pathEffect = DashPathEffect(floatArrayOf(10f, 6f), 0f)
        }
        return Block(22) { c, y -> c.drawLine(0f, y + 10f, width.toFloat(), y + 10f, p) }
      }
      "qr" -> {
        val rows = line.optJSONArray("rows") ?: return Block(0) { _, _ -> }
        val n = rows.length()
        if (n == 0) return Block(0) { _, _ -> }
        // Whole dots per square and no smoothing, so the edges stay sharp for the camera.
        val cell = (line.optInt("size", 240).coerceAtMost(width) / n).coerceAtLeast(1)
        val quiet = cell * 3
        val left = ((width - n * cell) / 2).toFloat()
        val p = Paint().apply {
          color = Color.BLACK
          isAntiAlias = false
        }
        return Block(n * cell + 2 * quiet) { c, y ->
          for (r in 0 until n) {
            val row = rows.getString(r)
            for (i in row.indices) {
              if (row[i] == '1') {
                val x0 = left + i * cell
                val y0 = y + quiet + r * cell
                c.drawRect(x0, y0, x0 + cell, y0 + cell, p)
              }
            }
          }
        }
      }
      "row" -> {
        val p = paint(line)
        val right = line.optString("right")
        val rightWidth = ceil(p.measureText(right)).toInt().coerceAtMost(width / 2)
        val leftLayout = layout(line.optString("left"), p, width - rightWidth - 16, "left")
        val rightLayout = layout(right, p, rightWidth + 1, "right")
        return Block(maxOf(leftLayout.height, rightLayout.height) + GAP) { c, y ->
          drawAt(c, 0f, y, leftLayout)
          drawAt(c, (width - rightWidth - 1).toFloat(), y, rightLayout)
        }
      }
      "box" -> {
        val pad = 10
        val l = layout(line.optString("text"), paint(line), width - 2 * pad, line.optString("align", "left"))
        val p = Paint().apply {
          color = Color.BLACK
          style = Paint.Style.STROKE
          strokeWidth = 3f
        }
        return Block(l.height + 2 * pad + GAP + 4) { c, y ->
          c.drawRect(2f, y + 2f, width - 2f, y + l.height + 2 * pad, p)
          drawAt(c, pad.toFloat(), y + pad, l)
        }
      }
      else -> {
        val indent = line.optInt("indent", 0)
        val l = layout(line.optString("text"), paint(line), width - indent, line.optString("align", "left"))
        return Block(l.height + GAP) { c, y -> drawAt(c, indent.toFloat(), y, l) }
      }
    }
  }

  /** ESC/POS raster bytes (GS v 0), in short bands so small printer buffers cope. */
  fun toEscPos(bitmap: Bitmap): ByteArray {
    val w = bitmap.width
    val rowBytes = (w + 7) / 8
    val out = ByteArrayOutputStream(rowBytes * bitmap.height + 1024)
    var top = 0
    while (top < bitmap.height) {
      val rows = minOf(BAND_ROWS, bitmap.height - top)
      val pixels = IntArray(w * rows)
      bitmap.getPixels(pixels, 0, w, 0, top, w, rows)
      out.write(
        byteArrayOf(
          0x1D, 0x76, 0x30, 0x00,
          (rowBytes and 0xFF).toByte(), (rowBytes shr 8).toByte(),
          (rows and 0xFF).toByte(), (rows shr 8).toByte()
        )
      )
      val data = ByteArray(rowBytes * rows)
      for (r in 0 until rows) {
        for (x in 0 until w) {
          val px = pixels[r * w + x]
          val grey = (Color.red(px) * 30 + Color.green(px) * 59 + Color.blue(px) * 11) / 100
          if (grey < 150) {
            val i = r * rowBytes + (x shr 3)
            data[i] = (data[i].toInt() or (0x80 shr (x and 7))).toByte()
          }
        }
      }
      out.write(data)
      top += rows
    }
    return out.toByteArray()
  }
}
