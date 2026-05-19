import { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import './MenuManagement.css';
import api from '../../api/api';
import { useSocket } from '../../context/SocketContext';
import { useCustomAlert } from '../../hooks/useCustomAlert';
import CustomModal from '../../components/CustomModal';

const MenuManagement = () => {
  const socket = useSocket();
  const { modalState, showAlert, showConfirm, closeModal: closeGlobalModal } = useCustomAlert();

  const [dishes, setDishes] = useState([]);
  const [filteredDishes, setFilteredDishes] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isDishModalOpen, setIsDishModalOpen] = useState(false);
  const [editingDish, setEditingDish] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [businessOpen, setBusinessOpen] = useState(true);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    category: 'extras',
    stock_quantity: 0,
  });

  const categories = [
    { value: 'all', label: 'All', icon: '🍽️' },
    { value: 'munchies', label: 'Munchies', icon: '🥐' },
    { value: 'drinks', label: 'Drinks', icon: '🥤' },
    { value: 'meals', label: 'Meals', icon: '🍲' },
    { value: 'extras', label: 'Extras', icon: '🍟' },
  ];

  useEffect(() => {
    loadDishes(activeCategory);
    checkBusinessStatus();
  }, []);

  const checkBusinessStatus = async () => {
    try {
      const res = await api.get('/settings/business-status');
      setBusinessOpen(res.data.business_open ?? true);
    } catch (err) {
      console.error('Failed to load business status:', err);
      showAlert('Could not load business status. Using default (open).', 'Warning');
      setBusinessOpen(true);
    }
  };

  // Real-time updates: business status + stock changes
  useEffect(() => {
    if (!socket) return;

    // Business status
    socket.on('business-status-updated', (data) => {
      setBusinessOpen(data.business_open);
      showAlert(
        data.business_open
          ? 'Cafeteria is now OPEN for orders!'
          : 'Cafeteria is now CLOSED. No new orders can be placed.',
        'Business Status Update',
        data.business_open ? 'success' : 'warning'
      );
    });

    // Stock updates from orders
    socket.on('stock-updated', (data) => {
      if (!data.updated || !Array.isArray(data.updated)) return;

      const updatedIds = new Set(data.updated.map(u => u.dish_id));

      setDishes(prevDishes =>
        prevDishes.map(dish => {
          if (updatedIds.has(dish.id)) {
            const update = data.updated.find(u => u.dish_id === dish.id);
            const newStock = Math.max(0, dish.stock_quantity - (update?.quantity_reduced || 0));
            return { ...dish, stock_quantity: newStock };
          }
          return dish;
        })
      );

      setFilteredDishes(prev =>
        prev.map(dish => {
          if (updatedIds.has(dish.id)) {
            const update = data.updated.find(u => u.dish_id === dish.id);
            const newStock = Math.max(0, dish.stock_quantity - (update?.quantity_reduced || 0));
            return { ...dish, stock_quantity: newStock };
          }
          return dish;
        })
      );

      if (data.updated.length > 0) {
        showAlert(
          `Stock updated for ${data.updated.length} dish(es) due to recent order(s)`,
          'Stock Update',
          'info'
        );
      }
    });

    return () => {
      socket.off('business-status-updated');
      socket.off('stock-updated');
    };
  }, [socket, showAlert]);

  const toggleBusiness = (shouldOpen) => {
    const action = shouldOpen ? 'OPEN' : 'CLOSE';

    showConfirm(
      `Are you sure you want to ${action} the business?`,
      async () => {
        try {
          await api.post('/settings/business-toggle', { open: shouldOpen });
          setBusinessOpen(shouldOpen);
          showAlert(`Business is now ${shouldOpen ? 'OPEN' : 'CLOSED'}`, 'Success', 'success');
        } catch (err) {
          showAlert(
            err.response?.data?.message || 'Failed to update business status',
            'Error',
            'error'
          );
        }
      },
      `Confirm ${action}`,
      `Yes, ${action}`,
      'Cancel'
    );
  };

  const loadDishes = async (category = 'all') => {
    setLoading(true);
    setError(null);
    try {
      let url = '/dishes';
      if (category !== 'all') url += `?category=${category}`;
      const res = await api.get(url);
      const data = res.data || [];
      setDishes(data);
      setFilteredDishes(data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load dishes';
      setError(msg);
      showAlert(msg, 'Loading Error', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryClick = (category) => {
    setActiveCategory(category);
    loadDishes(category);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    if (e.target.files?.[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const openDishModal = (dish = null) => {
    if (dish) {
      setEditingDish(dish);
      setFormData({
        name: dish.name,
        description: dish.description || '',
        price: dish.price,
        category: dish.category || 'extras',
        stock_quantity: dish.stock_quantity || 0,
      });
      setSelectedFile(null);
    } else {
      setEditingDish(null);
      setFormData({
        name: '',
        description: '',
        price: '',
        category: 'extras',
        stock_quantity: 0,
      });
      setSelectedFile(null);
    }
    setIsDishModalOpen(true);
  };

  const closeDishModal = () => {
    setIsDishModalOpen(false);
    setEditingDish(null);
    setSelectedFile(null);
    setFormData({ name: '', description: '', price: '', category: 'extras', stock_quantity: 0 });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.price) {
      showAlert('Name and price are required', 'Validation Error', 'warning');
      return;
    }

    const data = new FormData();
    data.append('name', formData.name.trim());
    data.append('description', formData.description.trim());
    data.append('price', Number(formData.price));
    data.append('category', formData.category);
    data.append('stock_quantity', Number(formData.stock_quantity));

    if (selectedFile) {
      data.append('image', selectedFile);
    }

    try {
      let res;
      if (editingDish) {
        res = await api.put(`/dishes/${editingDish.id}`, data);
        setDishes(prev => prev.map(d => d.id === editingDish.id ? res.data : d));
        showAlert('Dish updated successfully!', 'Success', 'success');
      } else {
        res = await api.post('/dishes', data);
        setDishes(prev => [...prev, res.data]);
        showAlert('Dish added successfully!', 'Success', 'success');
      }
      closeDishModal();
      loadDishes(activeCategory);
    } catch (err) {
      showAlert(
        err.response?.data?.message || 'Failed to save dish',
        'Error',
        'error'
      );
    }
  };

  const handleDelete = (id) => {
    showConfirm(
      'Are you sure you want to delete this dish? This action cannot be undone.',
      async () => {
        try {
          await api.delete(`/dishes/${id}`);
          setDishes(prev => prev.filter(d => d.id !== id));
          showAlert('Dish deleted successfully', 'Success', 'success');
        } catch (err) {
          showAlert('Delete failed', 'Error', 'error');
        }
      },
      'Confirm Delete',
      'Delete',
      'Cancel'
    );
  };

  const handleStockUpdate = async (id, newStock) => {
    const qty = parseInt(newStock, 10);
    if (isNaN(qty) || qty < 0) {
      showAlert('Please enter a valid non-negative number', 'Invalid Input', 'warning');
      return;
    }

    try {
      await api.patch(`/dishes/${id}/stock`, { stock_quantity: qty });
      setDishes(prev =>
        prev.map(d => d.id === id ? { ...d, stock_quantity: qty } : d)
      );
      showAlert('Stock updated successfully', 'Success', 'success');
    } catch (err) {
      showAlert('Failed to update stock', 'Error', 'error');
    }
  };

  // Fixed image loading - use backend port explicitly
  const getImageUrl = (imageUrl) => {
    if (!imageUrl) return 'https://via.placeholder.com/300x200?text=No+Image';

    // Use the backend port (5000) regardless of frontend port
    const backendHost = window.location.hostname;
    const backendPort = 5000; // ← change only if your backend port is different
    const base = `http://${backendHost}:${backendPort}`;

    const path = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`;
    return `${base}${path}`;
  };

  const getStockStatus = (qty) => {
    if (qty === 0) return { text: 'Out of Stock', class: 'out' };
    if (qty <= 10) return { text: 'Low Stock', class: 'low' };
    return { text: 'In Stock', class: 'ok' };
  };

  if (loading) {
    return (
      <div className="menu-mgmt-wrapper">
        <Navbar />
        <div className="menu-mgmt-container center">
          <div className="spinner" />
          <p>Loading menu...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="menu-mgmt-wrapper">
      <Navbar />

      <div className="menu-mgmt-container">
        {error && (
          <div className="error-banner">
            {error}
            <button onClick={() => {
              setError(null);
              loadDishes(activeCategory);
            }}>Retry</button>
          </div>
        )}

        <header className="menu-mgmt-header">
          <h1>Menu Management</h1>
          <p>Add, edit, manage stock and categories</p>

          <div className="business-controls">
            <button
              onClick={() => toggleBusiness(true)}
              className={`business-btn ${businessOpen ? 'active' : ''}`}
              disabled={businessOpen}
            >
              Open Business
            </button>
            <button
              onClick={() => toggleBusiness(false)}
              className={`business-btn ${!businessOpen ? 'active' : ''}`}
              disabled={!businessOpen}
            >
              Close Business
            </button>
            <span className={`status-indicator ${businessOpen ? 'open' : 'closed'}`}>
              {businessOpen ? '🟢 Open' : '🔴 Closed'}
            </span>
          </div>

          <button onClick={() => openDishModal()} className="add-dish-btn">
            + Add New Dish
          </button>
        </header>

        <div className="category-filters">
          {categories.map(cat => (
            <button
              key={cat.value}
              className={`category-btn ${activeCategory === cat.value ? 'active' : ''}`}
              onClick={() => handleCategoryClick(cat.value)}
            >
              <span className="icon">{cat.icon}</span>
              {cat.label}
            </button>
          ))}
        </div>

        <div className="dishes-grid">
          {filteredDishes.length === 0 ? (
            <div className="empty-state">
              <p>No dishes found in {activeCategory === 'all' ? 'the menu' : activeCategory}.</p>
            </div>
          ) : (
            filteredDishes.map(dish => {
              const status = getStockStatus(dish.stock_quantity);
              return (
                <div key={dish.id} className="dish-card">
                  <div className="dish-image-container">
                    <img
                      className="dish-image"
                      src={getImageUrl(dish.image_url)}
                      alt={dish.name}
                      onError={e => e.target.src = 'https://via.placeholder.com/300x200?text=Image+Error'}
                    />
                  </div>

                  <div className="dish-content">
                    <h3>{dish.name}</h3>
                    <span className={`category-pill ${dish.category}`}>
                      {dish.category}
                    </span>
                    <p className="description">{dish.description || 'No description'}</p>
                    <p className="price">₦{Number(dish.price).toLocaleString()}</p>

                    <div className="stock-control">
                      <label>Stock</label>
                      <input
                        type="number"
                        min="0"
                        value={dish.stock_quantity}
                        onChange={e => handleStockUpdate(dish.id, e.target.value)}
                      />
                      <span className={`stock-badge ${status.class}`}>
                        {status.text} ({dish.stock_quantity})
                      </span>
                    </div>

                    <div className="actions">
                      <button className="edit" onClick={() => openDishModal(dish)}>
                        Edit
                      </button>
                      <button className="delete" onClick={() => handleDelete(dish.id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Dish Add/Edit Modal */}
        {isDishModalOpen && (
          <div className="modal-overlay" onClick={closeDishModal}>
            <div className="modal-content" onClick={e => e.stopPropagation()}>
              <h2>{editingDish ? 'Edit Dish' : 'Add New Dish'}</h2>

              <form onSubmit={handleSubmit}>
                <div className="form-row">
                  <label>Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div className="form-row">
                  <label>Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    rows={4}
                  />
                </div>

                <div className="form-row">
                  <label>Price (₦) *</label>
                  <input
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleInputChange}
                    min="1"
                    step="0.01"
                    required
                  />
                </div>

                <div className="form-row">
                  <label>Category *</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="munchies">Munchies</option>
                    <option value="drinks">Drinks</option>
                    <option value="meals">Meals</option>
                    <option value="extras">Extras</option>
                  </select>
                </div>

                <div className="form-row">
                  <label>Stock</label>
                  <input
                    type="number"
                    name="stock_quantity"
                    value={formData.stock_quantity}
                    onChange={handleInputChange}
                    min="0"
                  />
                </div>

                <div className="form-row">
                  <label>Image {editingDish ? '(leave blank to keep current)' : '*'}</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    required={!editingDish}
                  />

                  {(selectedFile || (editingDish && editingDish.image_url && !selectedFile)) && (
                    <div className="image-preview">
                      <img
                        src={selectedFile
                          ? URL.createObjectURL(selectedFile)
                          : getImageUrl(editingDish.image_url)}
                        alt="Preview"
                      />
                    </div>
                  )}
                </div>

                <div className="modal-actions">
                  <button type="submit" className="btn primary">
                    {editingDish ? 'Update Dish' : 'Add Dish'}
                  </button>
                  <button type="button" className="btn secondary" onClick={closeDishModal}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      <CustomModal
        isOpen={modalState.isOpen}
        onClose={closeGlobalModal}
        title={modalState.title}
        message={modalState.message}
        type={modalState.type}
        confirmText={modalState.confirmText}
        cancelText={modalState.cancelText}
        onConfirm={modalState.onConfirm}
      />
    </div>
  );
};

export default MenuManagement;