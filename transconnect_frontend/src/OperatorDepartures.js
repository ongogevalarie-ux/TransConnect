
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import operatorApi from "./services/operatorApi";

function OperatorDepartures({ profile }) {
  const [departures, setDepartures] = useState([]);
  const [schedules, setSchedules] = useState([]);

  const [form, setForm] = useState({
    schedule: "",
    travel_date: "",
  });

  const [filter, setFilter] = useState("UPCOMING");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canManage = [
    "COMPANY_ADMIN",
    "OPERATIONS_MANAGER",
  ].includes(profile?.role);

  const today = new Date().toLocaleDateString("en-CA");

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [departureResponse, scheduleResponse] = await Promise.all([
        operatorApi.get("schedules/departures/"),
        operatorApi.get("schedules/"),
      ]);

      const departureData = Array.isArray(departureResponse.data)
        ? departureResponse.data
        : departureResponse.data.results || [];

      const scheduleData = Array.isArray(scheduleResponse.data)
        ? scheduleResponse.data
        : scheduleResponse.data.results || [];

      setDepartures(departureData);
      setSchedules(scheduleData);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load departures. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.schedule || !form.travel_date) {
      setError("Please select a schedule and travel date.");
      return;
    }

    if (form.travel_date < today) {
      setError("Please select today or a future travel date.");
      return;
    }

    setSaving(true);

    try {
      await operatorApi.post(" schedules/departures/", {
        schedule: Number(form.schedule),
        travel_date: form.travel_date,
        is_active: true,
      });

      setSuccess("Departure created successfully.");

      setForm({
        schedule: "",
        travel_date: "",
      });

      await loadData();
    } catch (err) {
      const responseData = err.response?.data;

      if (responseData && typeof responseData === "object") {
        const messages = Object.entries(responseData).map(
          ([field, value]) => {
            const detail = Array.isArray(value)
              ? value.join(", ")
              : typeof value === "object"
                ? JSON.stringify(value)
                : String(value);

            return `${field}: ${detail}`;
          }
        );

        setError(messages.join(" | "));
      } else {
        setError("Unable to create departure. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (departure) => {
    const action = departure.is_active ? "deactivate" : "activate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this departure?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await operatorApi.patch(
        ` schedules/departures/${departure.id}/`,
        { is_active: !departure.is_active }
      );

      setSuccess(`Departure ${action}d successfully.`);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        `Unable to ${action} this departure.`
      );
    }
  };

  const filteredDepartures = departures.filter((departure) => {
    if (filter === "UPCOMING") {
      return departure.travel_date >= today;
    }

    if (filter === "PAST") {
      return departure.travel_date < today;
    }

    if (filter === "ACTIVE") {
      return departure.is_active;
    }

    if (filter === "INACTIVE") {
      return !departure.is_active;
    }

    return true;
  });

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(`${date}T00:00:00`).toLocaleDateString(
      "en-KE",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
      }
    );
  };

  return (
    <div className="operator-schedules-page">
      <div className="operator-page-heading">
        <div>
          <span className="operator-dashboard-kicker">
            OPERATOR WORKSPACE
          </span>

          <h1>Departure management</h1>

          <p>
            Create and manage dated trips for{" "}
            <strong>{profile?.company || "your company"}</strong>.
          </p>
        </div>

        <Link
          to="/operator-dashboard"
          className="operator-back-link"
        >
          Back to dashboard
        </Link>
      </div>

      {error && (
        <div className="operator-message operator-message-error">
          {error}
        </div>
      )}

      {success && (
        <div className="operator-message operator-message-success">
          {success}
        </div>
      )}

      {canManage && (
        <section className="operator-schedule-form-card">
          <h2>Create a departure</h2>

          <p>
            Select one of your company's schedules and assign it a
            travel date.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="operator-schedule-form-grid">
              <div className="operator-form-group">
                <label htmlFor="departure-schedule">
                  Travel schedule
                </label>

                <select
                  id="departure-schedule"
                  name="schedule"
                  value={form.schedule}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select a schedule</option>

                  {schedules.map((schedule) => (
                    <option key={schedule.id} value={schedule.id}>
                      {schedule.route_details
                        ? `${schedule.route_details.origin} - ${schedule.route_details.destination}`
                        : `Schedule #${schedule.id}`}
                      {" | "}
                      {schedule.departure_time}
                    </option>
                  ))}
                </select>
              </div>

              <div className="operator-form-group">
                <label htmlFor="travel-date">
                  Travel date
                </label>

                <input
                  id="travel-date"
                  type="date"
                  name="travel_date"
                  min={today}
                  value={form.travel_date}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="operator-primary-button"
              disabled={saving}
            >
              {saving ? "Creating departure..." : "Create departure"}
            </button>
          </form>
        </section>
      )}

      <section className="operator-schedule-list-section">
        <div className="operator-schedule-list-heading">
          <div>
            <h2>Company departures</h2>
            <p>
              View and manage your company's dated trips.
            </p>
          </div>

          <button
            type="button"
            className="operator-refresh-button"
            onClick={loadData}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        <div className="operator-departure-filters">
          {[
            ["UPCOMING", "Upcoming"],
            ["PAST", "Past trips"],
            ["ACTIVE", "Active"],
            ["INACTIVE", "Inactive"],
            ["ALL", "All departures"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={
                filter === value
                  ? "operator-departure-filter active"
                  : "operator-departure-filter"
              }
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="operator-empty-message">
            Loading departures...
          </p>
        ) : filteredDepartures.length === 0 ? (
          <p className="operator-empty-message">
            No departures found in this section.
          </p>
        ) : (
          <div className="operator-schedule-table-wrapper">
            <table className="operator-schedule-table">
              <thead>
                <tr>
                  <th>Travel date</th>
                  <th>Route</th>
                  <th>Departure</th>
                  <th>Arrival</th>
                  <th>Seat capacity</th>
                  <th>Status</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>

              <tbody>
                {filteredDepartures.map((departure) => (
                  <tr key={departure.id}>
                    <td>{formatDate(departure.travel_date)}</td>

                    <td>
                      {departure.schedule_details?.route || "—"}
                    </td>

                    <td>
                      {departure.schedule_details?.departure_time || "—"}
                    </td>

                    <td>
                      {departure.schedule_details?.arrival_time || "—"}
                    </td>

                    <td>
                      {departure.schedule_details?.seat_capacity ?? "—"}
                    </td>

                    <td>
                      <span
                        className={
                          departure.is_active
                            ? "operator-departure-status active"
                            : "operator-departure-status inactive"
                        }
                      >
                        {departure.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    {canManage && (
                      <td>
                        <button
                          type="button"
                          className="operator-delete-button"
                          onClick={() => handleToggleStatus(departure)}
                        >
                          {departure.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default OperatorDepartures;
