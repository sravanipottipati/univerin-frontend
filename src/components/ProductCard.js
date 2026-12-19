import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { Text } from './AppText';
import { radius } from '../theme';

export default function ProductCard({ product, quantity, onAdd, onRemove }) {
  const [imgError, setImgError] = useState(false);

  const imageUrl = product.image_url || null;

  return (
    <View style={styles.card}>
      {/* Left — Info */}
      <View style={styles.info}>
        <Text style={styles.name}>{product.name}</Text>
        {product.description ? (
          <Text style={styles.desc} numberOfLines={2}>{product.description}</Text>
        ) : null}
        <Text style={styles.price}>₹{product.price}</Text>
      </View>

      {/* Right — Image + Add button */}
      <View style={styles.right}>
        <View style={styles.imageContainer}>
          {imageUrl && !imgError ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.image}
              onError={() => setImgError(true)}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Text style={styles.imagePlaceholderText}>🛒</Text>
            </View>
          )}
        </View>

        <View style={styles.qtyControl}>
          {quantity === 0 ? (
            <TouchableOpacity style={styles.addBtn} onPress={onAdd}>
              <Text style={styles.addBtnText}>ADD</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.qtyRow}>
              <TouchableOpacity style={styles.qtyBtn} onPress={onRemove}>
                <Text style={styles.qtyBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.qtyText}>{quantity}</Text>
              <TouchableOpacity style={styles.qtyBtn} onPress={onAdd}>
                <Text style={styles.qtyBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff', borderRadius: radius.lg, padding: 16,
    marginBottom: 12, flexDirection: 'row',
    alignItems: 'center', elevation: 1,
    borderWidth: 1, borderColor: '#E6EAF2',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4,
  },
  info: { flex: 1, paddingRight: 12 },
  name: { fontSize: 15, fontWeight: '700', color: '#111', marginBottom: 4 },
  desc: { fontSize: 12, color: '#5B6785', marginBottom: 6, lineHeight: 18 },
  price: { fontSize: 16, fontWeight: 'bold', color: '#111' },
  right: { alignItems: 'center', gap: 10 },
  imageContainer: {
    width: 80, height: 80, borderRadius: radius.md,
    overflow: 'hidden', marginBottom: 8,
  },
  image: {
    width: '100%', height: '100%',
  },
  imagePlaceholder: {
    width: 80, height: 80, borderRadius: radius.md,
    backgroundColor: '#F5F7FC', justifyContent: 'center', alignItems: 'center',
    marginBottom: 8,
  },
  imagePlaceholderText: { fontSize: 30 },
  qtyControl: { alignItems: 'center' },
  addBtn: {
    borderWidth: 1.5, borderColor: '#111',
    borderRadius: radius.sm, paddingHorizontal: 18, paddingVertical: 6,
  },
  addBtnText: { color: '#111', fontWeight: 'bold', fontSize: 13 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: {
    backgroundColor: '#111', width: 28, height: 28,
    borderRadius: radius.sm, justifyContent: 'center', alignItems: 'center',
  },
  qtyBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  qtyText: { fontSize: 16, fontWeight: 'bold', minWidth: 20, textAlign: 'center', color: '#111' },
});