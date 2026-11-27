
import React, { useCallback, useEffect, useMemo, useState } from "react";
import api from "./services/api";

function PassengerManagement() {
  const [passengers, setPassengers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedPassenger, setSelectedPassenger] = useState(null);

  const getPassengers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("auth/admin/passengers/");
      setPassengers(response.data.passengers || []);
    } catch (err) {
      if (err.response?.status === 401) {
        setError("Your session has expired. Please log in again.");
      } else if (err.response?.status === 403) {
        setError("Administrator privileges are required.");
      } else {
        setError("Unable to retrieve passenger accounts.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getPassengers();
  }, [getPassengers]);
  const updatePassengerStatus = async (passenger) => {
  const newStatus = !passenger.is_active;

  const action = newStatus ? "activate" : "deactivate";

  const confirmed = window.confirm(
    `Are you sure you want to ${action} ${passenger.username}'s account?`
  );

  if (!confirmed) return;

  try {
    await api.patch(
      `auth/admin/passengers/${passenger.id}/status/`,
      { is_active: newStatus }
    );

    await getPassengers();

    if (selectedPassenger?.id === passenger.id) {
      setSelectedPassenger((previous) => ({
        ...previous,
        is_active: newStatus,
      }));
    }
  } catch (err) {
    alert(
      err.response?.data?.error ||
      "Unable to update passenger account status."
    );
  }
};

  const filteredPassengers = useMemo(() => {
    return passengers.filter((passenger) => {
      const searchText = search.toLowerCase();

      const matchesSearch = [
        passenger.username,
        passenger.first_name,
        passenger.last_name,
        passenger.email,
      ].some((value) => value?.toLowerCase().includes(searchText));

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && passenger.is_active) ||
        (statusFilter === "INACTIVE" && !passenger.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [passengers, search, statusFilter]);

  const activeCount = passengers.filter((p) => p.is_active).length;
  const inactiveCount = passengers.length - activeCount;

  return (
    <section className="tc-passenger-management">
      <div className="tc-passenger-header">
        <div>
          <h2>Passenger Management</h2>
          <p>Manage passenger accounts.</p>
        </div>

        <button type="button" onClick={getPassengers}>
          Refresh
        </button>
      </div>

      <div className="tc-passenger-stats">
        <div>
          <span>Total Passengers</span>
          <strong>{passengers.length}</strong>
        </div>

        <div>
          <span>Active Accounts</span>
          <strong>{activeCount}</strong>
        </div>

        <div>
          <span>Inactive Accounts</span>
          <strong>{inactiveCount}</strong>
        </div>
      </div>

      <div className="tc-passenger-toolbar">
        <input
          type="text"
          placeholder="Search by name, username or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All Accounts</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      {loading && <p>Loading passenger accounts...</p>}

      {error && <p className="error-message">{error}</p>}

     
{!loading && !error && (
  <>
    <div className="tc-passenger-table-wrapper">
      <table className="tc-passenger-table">
        <thead>
          <tr>
            <th>Passenger</th>
            <th>Email</th>
            <th>Registered</th>
            <th>Bookings</th>
            <th>Account Status</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {filteredPassengers.length > 0 ? (
            filteredPassengers.map((passenger) => (
              <tr key={passenger.id}>
                <td>
                  <strong>
                    {[passenger.first_name, passenger.last_name]
                      .filter(Boolean)
                      .join(" ") || passenger.username}
                  </strong>
                  <small>@{passenger.username}</small>
                </td>

                <td>{passenger.email || "Not provided"}</td>

                <td>
                  {passenger.date_joined
                    ? new Date(passenger.date_joined).toLocaleDateString()
                    : "—"}
                </td>

                <td>{passenger.booking_count}</td>

                <td>
                  <span
                    className={`tc-passenger-status ${
                      passenger.is_active ? "active" : "inactive"
                    }`}
                  >
                    {passenger.is_active ? "Active" : "Inactive"}
                  </span>
                </td>

                <td>
  <div className="tc-passenger-actions">
    <button
      type="button"
      className="tc-passenger-view-btn"
      onClick={() => setSelectedPassenger(passenger)}
    >
      View Details
    </button>

    <button
      type="button"
      className={
        passenger.is_active
          ? "tc-passenger-deactivate-btn"
          : "tc-passenger-activate-btn"
      }
      onClick={() => updatePassengerStatus(passenger)}
    >
      {passenger.is_active ? "Deactivate" : "Activate"}
    </button>
  </div>
</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="6">
                No passenger accounts match your search.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>

    {selectedPassenger && (
      <div className="tc-passenger-modal-overlay">
        <div className="tc-passenger-modal">
          <div className="tc-passenger-modal-header">
            <div>
              <h3>Passenger Details</h3>
              <p>Account information</p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedPassenger(null)}
            >
              {"\u00D7"}
            </button>
          </div>

          <div className="tc-passenger-details">
            <div>
              <span>Full Name</span>
              <strong>
                {[selectedPassenger.first_name, selectedPassenger.last_name]
                  .filter(Boolean)
                  .join(" ") || "Not provided"}
              </strong>
            </div>

            <div>
              <span>Username</span>
              <strong>{selectedPassenger.username}</strong>
            </div>

            <div>
              <span>Email Address</span>
              <strong>{selectedPassenger.email || "Not provided"}</strong>
            </div>

            <div>
              <span>Account Status</span>
              <strong>
                {selectedPassenger.is_active ? "Active" : "Inactive"}
              </strong>
            </div>

            <div>
              <span>Registration Date</span>
              <strong>
                {selectedPassenger.date_joined
                  ? new Date(selectedPassenger.date_joined).toLocaleString()
                  : "Not available"}
              </strong>
            </div>

            <div>
              <span>Total Bookings</span>
              <strong>{selectedPassenger.booking_count}</strong>
            </div>
          </div>

          <button
            type="button"
            className="tc-passenger-close-btn"
            onClick={() => setSelectedPassenger(null)}
          >
            Close
          </button>
        </div>
      </div>
    )}
    </>
    )}


      <p className="tc-passenger-results">
        Showing {filteredPassengers.length} of {passengers.length} passengers
      </p>
    </section>
  );
}

export default PassengerManagement;