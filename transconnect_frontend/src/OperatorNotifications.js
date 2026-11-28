
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import operatorApi from "./services/operatorApi";

function OperatorNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const fetchNotifications = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await operatorApi.get(
        "notifications/operator/"
      );

      setNotifications(response.data.notifications || []);
      setUnreadCount(response.data.unread_count || 0);
    } catch (err) {
      console.error("Unable to load notifications:", err);

      setError(
        err.response?.data?.error ||
        "Unable to load notifications. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const markAsRead = async (notificationId) => {
    setUpdatingId(notificationId);

    try {
      await operatorApi.post(
        `notifications/operator/${notificationId}/read/`
      );

      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        )
      );

      setUnreadCount((previous) =>
  Math.max(
    0,
    previous - (notifications.find(
      (notification) => notification.id === notificationId
    )?.is_read ? 0 : 1)
  )
);
    } catch (err) {
      console.error("Unable to mark notification as read:", err);

      setError(
        err.response?.data?.error ||
        "Unable to update this notification."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const formatDate = (date) => {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleString("en-KE", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const getTypeLabel = (type) => {
    const labels = {
      BOOKING: "Booking",
      PAYMENT: "Payment",
      SCHEDULE: "Schedule",
      ANNOUNCEMENT: "Announcement",
      GENERAL: "General",
    };

    return labels[type] || "Notification";
  };

  return (
    <div className="operator-notifications-page">
      <div className="operator-page-heading">
        <div>
          <span className="operator-dashboard-kicker">
            OPERATOR WORKSPACE
          </span>

          <h1>Notifications & Announcements</h1>

          <p>
            Stay informed about bookings, payments, schedule
            updates and company announcements.
          </p>
        </div>

        <Link
          to="/operator-dashboard"
          className="operator-back-link"
        >
          Back to dashboard
        </Link>
      </div>

      <div className="operator-notification-summary">
        <div>
          <span>Total notifications</span>
          <strong>{notifications.length}</strong>
        </div>

        <div>
          <span>Unread notifications</span>
          <strong>{unreadCount}</strong>
        </div>
      </div>

      <section className="operator-notification-section">
        <div className="operator-notification-heading">
          <div>
            <h2>Your notifications</h2>
            <p>
              Notifications for your operator account.
            </p>
          </div>

          <button
            type="button"
            className="operator-refresh-button"
            onClick={fetchNotifications}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {error && (
          <div className="operator-message operator-message-error">
            {error}
          </div>
        )}

        {loading ? (
          <div className="operator-notification-empty">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="operator-notification-empty">
            <h3>No notifications yet</h3>
            <p>
              New booking updates, payment confirmations and
              announcements will appear here.
            </p>
          </div>
        ) : (
          <div className="operator-notification-list">
            {notifications.map((notification) => (
              <article
                key={notification.id}
                className={`operator-notification-card ${
                  notification.is_read ? "read" : "unread"
                }`}
              >
                <div className="operator-notification-card-top">
                  <span
                    className={`operator-notification-type ${notification.notification_type?.toLowerCase()}`}
                  >
                    {getTypeLabel(notification.notification_type)}
                  </span>

                  <span className="operator-notification-date">
                    {formatDate(notification.created_at)}
                  </span>
                </div>

                <h3>{notification.title}</h3>

                <p>{notification.message}</p>

                <div className="operator-notification-card-bottom">
                  {notification.is_read ? (
                    <span className="operator-notification-read-label">
                      Read
                    </span>
                  ) : (
                    <>
                      <span className="operator-notification-unread-label">
                        Unread
                      </span>

                      <button
                        type="button"
                        className="operator-notification-read-button"
                        onClick={() =>
                          markAsRead(notification.id)
                        }
                        disabled={updatingId === notification.id}
                      >
                        {updatingId === notification.id
                          ? "Updating..."
                          : "Mark as read"}
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default OperatorNotifications;
