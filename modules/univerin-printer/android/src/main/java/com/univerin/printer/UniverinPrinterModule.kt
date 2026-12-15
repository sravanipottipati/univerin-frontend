package com.univerin.printer

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.IOException
import java.util.Timer
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import kotlin.concurrent.schedule

internal class PrinterException(code: String, message: String, cause: Throwable? = null) :
  CodedException(code, message, cause)

/**
 * Bluetooth Classic (SPP) receipt printing. Permissions are asked for in src/utils/printer.js
 * before any call. Error codes are part of the contract with that file:
 * E_INTERRUPTED means bytes were already sent, so the ticket MAY have printed.
 */
@SuppressLint("MissingPermission")
class UniverinPrinterModule : Module() {
  private val spp: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
  private val lock = Mutex()   // one job at a time

  private val context: Context
    get() = appContext.reactContext ?: throw PrinterException("E_UNAVAILABLE", "App is not ready.")

  private fun adapterOrNull(): BluetoothAdapter? =
    (context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

  private fun adapter(): BluetoothAdapter {
    val a = adapterOrNull() ?: throw PrinterException("E_UNAVAILABLE", "This phone has no Bluetooth.")
    if (!a.isEnabled) throw PrinterException("E_BT_OFF", "Bluetooth is off.")
    return a
  }

  override fun definition() = ModuleDefinition {
    Name("UniverinPrinter")

    AsyncFunction("paired") Coroutine { ->
      withContext(Dispatchers.IO) { guarded { adapter().bondedDevices.orEmpty().map { describe(it) } } }
    }

    AsyncFunction("scan") Coroutine { seconds: Int ->
      withContext(Dispatchers.IO) { guarded { scan(seconds) } }
    }

    AsyncFunction("pair") Coroutine { address: String ->
      withContext(Dispatchers.IO) { guarded { pair(address) } }
    }

    AsyncFunction("check") Coroutine { address: String ->
      withContext(Dispatchers.IO) {
        lock.withLock {
          guarded {
            val socket = connect(address)
            try { failIfNotReady(socket) } finally { close(socket) }
            true
          }
        }
      }
    }

    AsyncFunction("print") Coroutine { address: String, linesJson: String, width: Int, cut: Boolean ->
      withContext(Dispatchers.IO) { lock.withLock { guarded { print(address, linesJson, width, cut) } } }
    }
  }

  /** Turns Android's permission error into one the app can explain. */
  private inline fun <T> guarded(block: () -> T): T = try {
    block()
  } catch (e: SecurityException) {
    throw PrinterException("E_PERMISSION", "Bluetooth permission is missing.", e)
  }

  private fun describe(d: BluetoothDevice): Map<String, Any?> = mapOf(
    "name" to (d.name ?: ""),
    "address" to d.address,
    "paired" to (d.bondState == BluetoothDevice.BOND_BONDED),
    "printer" to (d.bluetoothClass?.majorDeviceClass == BluetoothClass.Device.Major.IMAGING)
  )

  private suspend fun scan(seconds: Int): List<Map<String, Any?>> {
    val bt = adapter()
    val found = ConcurrentHashMap<String, BluetoothDevice>()
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(c: Context?, intent: Intent?) {
        @Suppress("DEPRECATION")
        val d: BluetoothDevice? = intent?.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
        if (d != null) found[d.address] = d
      }
    }
    val filter = IntentFilter().apply {
      addAction(BluetoothDevice.ACTION_FOUND)
      addAction(BluetoothDevice.ACTION_NAME_CHANGED)
    }
    val ctx = context
    if (Build.VERSION.SDK_INT >= 33) {
      ctx.registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED)
    } else {
      ctx.registerReceiver(receiver, filter)
    }
    try {
      if (bt.isDiscovering) bt.cancelDiscovery()
      if (!bt.startDiscovery()) throw PrinterException("E_SCAN", "Could not start searching.")
      delay(seconds.coerceIn(3, 30) * 1000L)
    } finally {
      try { bt.cancelDiscovery() } catch (_: SecurityException) {}
      ctx.unregisterReceiver(receiver)
    }
    return found.values.map { describe(it) }
  }

  private fun device(address: String): BluetoothDevice = try {
    adapter().getRemoteDevice(address)
  } catch (e: IllegalArgumentException) {
    throw PrinterException("E_CONNECT", "Printer address is not valid.", e)
  }

  private suspend fun pair(address: String): Boolean {
    val d = device(address)
    if (d.bondState == BluetoothDevice.BOND_BONDED) return true
    if (d.bondState == BluetoothDevice.BOND_NONE && !d.createBond()) {
      throw PrinterException("E_PAIR", "Pairing did not start.")
    }
    // The phone shows its own PIN box; give the seller time to type it.
    var started = false
    repeat(120) {
      delay(500)
      when (d.bondState) {
        BluetoothDevice.BOND_BONDED -> return true
        BluetoothDevice.BOND_BONDING -> started = true
        else -> if (started || it > 10) throw PrinterException("E_PAIR", "Pairing was not completed.")
      }
    }
    throw PrinterException("E_PAIR", "Pairing took too long.")
  }

  private fun connect(address: String): BluetoothSocket {
    val d = device(address)
    if (d.bondState != BluetoothDevice.BOND_BONDED) {
      throw PrinterException("E_NOT_PAIRED", "Printer is not paired with this phone.")
    }
    try { adapter().cancelDiscovery() } catch (_: SecurityException) {}
    var last: IOException? = null
    for (secure in listOf(true, false)) {
      var socket: BluetoothSocket? = null
      try {
        socket = if (secure) d.createRfcommSocketToServiceRecord(spp)
        else d.createInsecureRfcommSocketToServiceRecord(spp)
        withDeadline(socket, 15_000) { socket.connect() }
        return socket
      } catch (e: IOException) {
        last = e
        close(socket)
      }
    }
    throw PrinterException("E_CONNECT", "Could not connect to the printer.", last)
  }

  private fun close(socket: BluetoothSocket?) {
    try { socket?.close() } catch (_: IOException) {}
  }

  /** Bluetooth calls can block for ever; closing the socket makes them fail instead. */
  private inline fun <T> withDeadline(socket: BluetoothSocket, ms: Long, block: () -> T): T {
    val timer = Timer(true)
    timer.schedule(ms) { close(socket) }
    try { return block() } finally { timer.cancel() }
  }

  /** Real-time status (DLE EOT n). null when the printer does not answer, which many don't. */
  private fun status(socket: BluetoothSocket, n: Int): Int? = withDeadline(socket, 5_000) {
    val input = socket.inputStream
    while (input.available() > 0) input.read()
    socket.outputStream.write(byteArrayOf(0x10, 0x04, n.toByte()))
    socket.outputStream.flush()
    var reply: Int? = null
    var waited = 0
    while (reply == null && waited < 600) {
      if (input.available() > 0) {
        val b = input.read()
        if (b and 0x93 == 0x12) reply = b   // fixed bits of a genuine status byte
      } else {
        Thread.sleep(30)
        waited += 30
      }
    }
    reply
  }

  private fun failIfNotReady(socket: BluetoothSocket) {
    try {
      val offline = status(socket, 2) ?: return
      if (offline and 0x04 != 0) throw PrinterException("E_COVER", "Printer cover is open.")
      if (offline and 0x20 != 0) throw PrinterException("E_PAPER", "Printer is out of paper.")
      val paper = status(socket, 4) ?: return
      if (paper and 0x60 != 0) throw PrinterException("E_PAPER", "Printer is out of paper.")
    } catch (e: IOException) {
      throw PrinterException("E_CONNECT", "Printer disconnected.", e)
    }
  }

  private fun print(address: String, linesJson: String, width: Int, cut: Boolean): Boolean {
    val (raster, rows) = try {
      val bitmap = ReceiptRenderer.render(linesJson, width, 12)
      Pair(ReceiptRenderer.toEscPos(bitmap), bitmap.height).also { bitmap.recycle() }
    } catch (e: Exception) {
      throw PrinterException("E_RENDER", "Could not prepare the receipt.", e)
    }

    val socket = connect(address)
    try {
      failIfNotReady(socket)
      // From here on the ticket may be (partly) on paper.
      try {
        withDeadline(socket, 45_000) {
          val out = socket.outputStream
          out.write(byteArrayOf(0x1B, 0x40))                       // initialise
          var i = 0
          while (i < raster.size) {
            val n = minOf(1024, raster.size - i)
            out.write(raster, i, n)
            i += n
          }
          out.write(byteArrayOf(0x1B, 0x64, 0x04))                 // feed 4 lines
          if (cut) out.write(byteArrayOf(0x1D, 0x56, 0x42, 0x00))  // feed to cutter and cut
          out.flush()
        }
        // Closing too early cuts off the end on cheap printers: 8 rows per mm, allow 60 mm/s.
        Thread.sleep(800L + rows * 1000L / 480)
        val paper = status(socket, 4)
        if (paper != null && paper and 0x60 != 0) {
          throw PrinterException("E_INTERRUPTED", "Paper ran out while printing.")
        }
      } catch (e: IOException) {
        throw PrinterException("E_INTERRUPTED", "Printer stopped while printing.", e)
      }
      return true
    } finally {
      close(socket)
    }
  }
}
