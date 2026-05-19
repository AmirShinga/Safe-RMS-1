// src/hooks/useCustomAlert.js
import { useState } from 'react';

export const useCustomAlert = () => {
  const [modalState, setModalState] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'alert',
    confirmText: 'Yes',
    cancelText: 'No',
    onConfirm: null,
  });

  const showAlert = (message, title = 'Alert') => {
    setModalState({
      isOpen: true,
      title,
      message,
      type: 'alert',
      onConfirm: null,
    });
  };

  const showConfirm = (message, onConfirm, title = 'Confirm', confirmText = 'Yes', cancelText = 'No') => {
    setModalState({
      isOpen: true,
      title,
      message,
      type: 'confirm',
      confirmText,
      cancelText,
      onConfirm,
    });
  };

  const closeModal = () => {
    setModalState(prev => ({ ...prev, isOpen: false }));
  };

  return {
    modalState,
    showAlert,
    showConfirm,
    closeModal,
  };
};