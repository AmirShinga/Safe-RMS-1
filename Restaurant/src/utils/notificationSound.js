export const playNotificationSound = () => {
  try {
    const audio = new Audio('/sounds/notification.aac');
    audio.volume = 0.6;
    audio.play().catch(() => {});
  } catch {}
};
