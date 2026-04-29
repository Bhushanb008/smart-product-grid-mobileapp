import React, {
  useEffect,
  useState,
  useRef,
  useMemo,
  useCallback,
} from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Image,
  StatusBar,
} from 'react-native';
import axios from 'axios';

const API = 'https://fakestoreapi.com/products';
const CATEGORIES = [
  'all',
  'electronics',
  'jewelery',
  "men's clothing",
  "women's clothing",
];
const SORT_OPTIONS = [
  { label: 'None', value: '' },
  { label: 'Price: Low to High', value: 'price-asc' },
  { label: 'Price: High to Low', value: 'price-desc' },
  { label: 'Rating: High to Low', value: 'rating-desc' },
];

export default function App() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortType, setSortType] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isModalVisible, setModalVisible] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);

  const undoStack = useRef([]);
  const redoStack = useRef([]);
  const requestIdRef = useRef(0);
  const isUserInteracting = useRef(false);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await axios.get(API);
      setProducts(res.data);
    } catch (error) {
      Alert.alert(
        'Please check internet',
        `We're having trouble connecting to the store.`,
        [{ text: 'Try Again', onPress: fetchProducts }],
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      if (isUserInteracting.current) {
        console.log('Live update paused to prevent conflict with user edit.');
        return;
      }

      setProducts(prev =>
        prev.map(item =>
          Math.random() > 0.8 ? { ...item, price: item.price + 0.1 } : item,
        ),
      );
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  const filteredData = useMemo(() => {
    let data = [...products];

    if (debouncedSearch)
      data = data.filter(txt =>
        txt.title.toLowerCase().includes(debouncedSearch.toLowerCase()),
      );
    if (selectedCategory !== 'all')
      data = data.filter(item => item.category === selectedCategory);

    if (sortType === 'price-asc') {
      data.sort((a, b) => a.price - b.price);
    } else if (sortType === 'price-desc') {
      data.sort((a, b) => b.price - a.price);
    } else if (sortType === 'rating-desc') {
      data.sort((a, b) => b.rating.rate - a.rating.rate);
    }

    return data;
  }, [products, debouncedSearch, selectedCategory, sortType]);

  const updateCategory = useCallback(
    async (id, newCategory) => {
      if (!id) return;

      const requestId = ++requestIdRef.current;
      const currentProduct = products.find(item => item?.id === id);
      if (!currentProduct || currentProduct.category === newCategory) return;

      undoStack.current.push({
        id,
        field: 'category',
        oldValue: currentProduct.category,
        newValue: newCategory,
      });
      redoStack.current = [];
      setHistoryCount(c => c + 1);

      setUpdatingId(id);
      setProducts(prev =>
        prev.map(p => (p.id === id ? { ...p, category: newCategory } : p)),
      );

      try {
        // API Simulation
        await new Promise((res, rej) =>
          setTimeout(() => (Math.random() > 0.1 ? res() : rej()), 1500),
        );
      } catch (err) {
        if (requestId === requestIdRef.current) {
          Alert.alert('Error', 'Update failed. Reverting...');
          setProducts(prev =>
            prev.map(p =>
              p.id === id ? { ...p, category: currentProduct.category } : p,
            ),
          );
        }
      } finally {
        if (requestId === requestIdRef.current) setUpdatingId(null);
      }
    },
    [products],
  );

  const undo = () => {
    const action = undoStack.current.pop();
    if (!action) return;
    redoStack.current.push(action);
    setProducts(prev =>
      prev.map(item =>
        item.id === action.id
          ? { ...item, [action.field]: action.oldValue }
          : item,
      ),
    );
    setHistoryCount(c => c + 1);
  };

  const redo = () => {
    const action = redoStack.current.pop();
    if (!action) return;
    undoStack.current.push(action);
    setProducts(prev =>
      prev.map(p =>
        p.id === action.id ? { ...p, [action.field]: action.newValue } : p,
      ),
    );
    setHistoryCount(c => c + 1);
  };

  const renderProduct = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: item.image }}
          style={styles.productImage}
          resizeMode="contain"
        />
      </View>

      <View style={styles.infoContainer}>
        <Text numberOfLines={2} style={styles.title}>
          {item.title}
        </Text>
        <Text style={styles.price}>${item.price.toFixed(2)}</Text>

        <Text style={{ fontSize: 12, color: '#f39c12' }}>
          ⭐ {item.rating.rate} ({item.rating.count})
        </Text>

        <TouchableOpacity
          style={styles.dropTrigger}
          onPress={() => {
            openCategoryModal(item);
          }}
        >
          {updatingId === item.id ? (
            <ActivityIndicator size="small" color="#3498db" />
          ) : (
            <Text style={styles.dropText} numberOfLines={1}>
              {item.category} ▾
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyText}>No products found 😢</Text>
      <TouchableOpacity
        style={styles.resetBtn}
        onPress={() => {
          setSearch('');
          setSelectedCategory('all');
          setSortType('');
        }}
      >
        <Text style={{ color: 'white' }}>Clear Filters</Text>
      </TouchableOpacity>
    </View>
  );

  const openCategoryModal = item => {
    isUserInteracting.current = true; // to pause bg updates
    setSelectedProduct(item);
    setModalVisible(true);
  };

  const closeCategoryModal = () => {
    isUserInteracting.current = false;
    setModalVisible(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={'dark-content'} backgroundColor={'#f5f5f5'} />
      <Text style={styles.header}>🛒 Smart Store</Text>

      <View style={styles.filterSection}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search items..."
          placeholderTextColor={'#000'}
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
        >
          {CATEGORIES.map(cat => (
            <TouchableOpacity
              key={cat}
              style={[
                styles.chip,
                selectedCategory === cat && styles.activeChip,
              ]}
              onPress={() => setSelectedCategory(cat)}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedCategory === cat && styles.activeChipText,
                ]}
              >
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.sortRow}>
          <Text style={{ fontWeight: 'bold', marginBottom: 10 }}>
            Sort By:{' '}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
          >
            {SORT_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.value}
                onPress={() => setSortType(opt.value)}
                style={{
                  backgroundColor: sortType === opt.value ? '#000000' : '#eee',
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 20,
                  marginRight: 8,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={[
                    styles.sortOpt,
                    sortType === opt.value && { color: '#fff' },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.undoRedo}
          onPress={undo}
          disabled={undoStack.current.length === 0}
        >
          <Text
            style={{ color: undoStack.current.length === 0 ? '#ccc' : 'red' }}
          >
            ↩ Undo
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.undoRedo}
          onPress={redo}
          disabled={redoStack.current.length === 0}
        >
          <Text
            style={{ color: redoStack.current.length === 0 ? '#ccc' : 'green' }}
          >
            Redo ↪
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="blue" />
      ) : (
        <FlatList
          data={filteredData}
          keyExtractor={item => item.id.toString()}
          numColumns={2}
          renderItem={renderProduct}
          ListEmptyComponent={renderEmpty}
          initialNumToRender={6}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={true}
          showsVerticalScrollIndicator={false}
        />
      )}

      <Modal visible={isModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Change Category</Text>
            {CATEGORIES.filter(c => c !== 'all').map(cat => (
              <TouchableOpacity
                key={cat}
                style={styles.option}
                onPress={() => {
                  updateCategory(selectedProduct.id, cat);
                  setModalVisible(false);
                }}
              >
                <Text style={styles.optionText}>{cat}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              onPress={() => closeCategoryModal()}
              style={{ marginTop: 10 }}
            >
              <Text style={{ color: 'red', textAlign: 'center' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 10 },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
  },
  filterSection: {
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
    elevation: 3,
  },
  searchInput: {
    borderBottomWidth: 1,
    borderColor: '#ddd',
    padding: 8,
    marginBottom: 10,
  },
  chipScroll: { flexDirection: 'row', marginBottom: 10 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#eee',
    marginRight: 8,
  },
  activeChip: { backgroundColor: 'blue' },
  chipText: { fontSize: 12, textTransform: 'capitalize' },
  activeChipText: { color: '#fff' },
  sortRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  sortOpt: { fontSize: 12, color: '#666' },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  undoRedo: {
    padding: 8,
    backgroundColor: '#fff',
    borderRadius: 5,
    width: '48%',
    alignItems: 'center',
    elevation: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '80%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 15,
  },
  option: { paddingVertical: 12, borderBottomWidth: 0.5, borderColor: '#eee' },
  optionText: {
    textAlign: 'center',
    textTransform: 'capitalize',
    fontSize: 16,
  },
  card: {
    flex: 1,
    margin: 8,
    padding: 10,
    backgroundColor: '#fff',
    borderRadius: 12,
    elevation: 4, // Android के लिए शैडो
    shadowColor: '#000', // iOS के लिए शैडो
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    justifyContent: 'space-between',
  },
  imageContainer: {
    width: '100%',
    height: 120, // इमेज की फिक्स्ड हाइट
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 10,
    overflow: 'hidden',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  infoContainer: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: '#333',
    height: 38,
  },
  price: {
    color: '#27ae60',
    fontWeight: 'bold',
    fontSize: 15,
    marginVertical: 4,
  },
  dropTrigger: {
    marginTop: 5,
    padding: 6,
    borderWidth: 1,
    borderColor: '#3498db',
    borderRadius: 6,
    backgroundColor: '#f0faff',
    alignItems: 'center',
  },
  dropText: {
    fontSize: 11,
    color: '#3498db',
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  emptyContainer: { alignItems: 'center', marginTop: 100 },
  emptyText: { fontSize: 16, color: '#565656', marginBottom: 15 },
  resetBtn: { backgroundColor: '#3498db', padding: 10, borderRadius: 8 },
});
