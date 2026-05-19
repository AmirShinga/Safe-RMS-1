// src/components/CustomModal.jsx
import React from 'react';
import './CustomModal.css';

const CustomModal = ({
  isOpen,
  onClose,
  title = '',
  message = '',
  confirmText = 'Yes',
  cancelText = 'No',
  onConfirm = null,
  type = 'confirm', // 'alert' | 'confirm' | 'info'
  children,
}) => {
  if (!isOpen) return null;

  const handleConfirm = () => {
    if (onConfirm) onConfirm();
    onClose();
  };

  return (
    <div className="custom-modal-overlay" onClick={onClose}>
      <div className="custom-modal-content" onClick={e => e.stopPropagation()}>
        {title && <h3 className="modal-title">{title}</h3>}

        <div className="modal-body">
          {message && <p className="modal-message">{message}</p>}
          {children}
        </div>

        <div className="modal-actions">
          {type === 'confirm' && (
            <>
              <button className="modal-btn cancel" onClick={onClose}>
                {cancelText}
              </button>
              <button className="modal-btn confirm" onClick={handleConfirm}>
                {confirmText}
              </button>
            </>
          )}

          {type === 'alert' && (
            <button className="modal-btn confirm" onClick={onClose}>
              OK
            </button>
          )}

          {type === 'info' && (
            <button className="modal-btn confirm" onClick={onClose}>
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomModal;