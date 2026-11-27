
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import operatorApi from "./services/operatorApi";

function OperatorFares({ profile }) {
  const [fares, setFares] = useState([]);
  const [routes, setRoutes] = useState([]);

  const [form, setForm] = useState({
    route: "",
    price_ksh: "",
  });

  const [editingFareId, setEditingFareId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canManage = [
    "COMPANY_ADMIN",
    "OPERATIONS_MANAGER",
  ].includes(profile?.role);

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [fareResponse, routeResponse] = await Promise.all([
        operatorApi.get("fares/"),
        operatorApi.get("routes/"),
      ]);

      const fareData = Array.isArray(fareResponse.data)
        ? fareResponse.data
        : fareResponse.data.results || [];

      const routeData = Array.isArray(routeResponse.data)
        ? routeResponse.data
        : routeResponse.data.results || [];

      setFares(fareData);
      setRoutes(routeData.filter((route) => route.is_active));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to load fares. Please try again."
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

  const resetForm = () => {
    setForm({
      route: "",
      price_ksh: "",
    });

    setEditingFareId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.route && !editingFareId) {
      setError("Please select a route.");
      return;
    }

    const price = Number(form.price_ksh);

    if (!form.price_ksh || !Number.isFinite(price) || price <= 0) {
      setError("Please enter a valid fare amount greater than zero.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        price_ksh: price,
      };

      if (editingFareId) {
        await operatorApi.patch(
          `fares/${editingFareId}/`,
          payload
        );

        setSuccess("Fare updated successfully.");
      } else {
        await operatorApi.post("fares/", {
          route: Number(form.route),
          price_ksh: price,
        });

        setSuccess("Fare added successfully.");
      }

      resetForm();
      await loadData();
    } catch (err) {
      const responseData = err.response?.data;

      if (responseData && typeof responseData === "object") {
        const messages = Object.entries(responseData)
          .map(([field, value]) => {
            const detail = Array.isArray(value)
              ? value.join(", ")
              : String(value);

            return `${field}: ${detail}`;
          });

        setError(messages.join(" | "));
      } else {
        setError("Unable to save fare. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (fare) => {
    setError("");
    setSuccess("");

    setEditingFareId(fare.id);

    setForm({
      route: String(fare.route),
      price_ksh: fare.price_ksh,
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleDelete = async (fareId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this fare?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await operatorApi.delete(`fares/${fareId}/`);

      setFares((previous) =>
        previous.filter((fare) => fare.id !== fareId)
      );

      if (editingFareId === fareId) {
        resetForm();
      }

      setSuccess("Fare deleted successfully.");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Unable to delete this fare."
      );
    }
  };

  const getRoute = (routeId) => {
    return routes.find(
      (route) => Number(route.id) === Number(routeId)
    );
  };

  const availableRoutes = routes.filter(
    (route) =>
      !fares.some(
        (fare) =>
          Number(fare.route) === Number(route.id) &&
          fare.id !== editingFareId
      )
  );

  return (
    <div className="operator-fares-page">
      <div className="operator-page-heading">
        <div>
          <span className="operator-dashboard-kicker">
            OPERATOR WORKSPACE
          </span>

          <h1>Fare management</h1>

          <p>
            Manage route fares for{" "}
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
        <section className="operator-fare-form-card">
          <h2>
            {editingFareId ? "Update fare" : "Add a new fare"}
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="operator-fare-form-grid">
              <div className="operator-form-group">
                <label htmlFor="fare-route">
                  Travel route
                </label>

                <select
                  id="fare-route"
                  name="route"
                  value={form.route}
                  onChange={handleChange}
                  disabled={Boolean(editingFareId)}
                  required={!editingFareId}
                >
                  <option value="">Select a route</option>

                  {(editingFareId
                    ? routes
                    : availableRoutes
                  ).map((route) => (
                    <option key={route.id} value={route.id}>
                      {route.origin} → {route.destination}
                    </option>
                  ))}
                </select>

                {editingFareId && (
                  <small>
                    Route cannot be changed while editing a fare.
                  </small>
                )}
              </div>

              <div className="operator-form-group">
                <label htmlFor="fare-price">
                  Fare amount (KSh)
                </label>

                <input
                  id="fare-price"
                  name="price_ksh"
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="e.g. 1500"
                  value={form.price_ksh}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="operator-fare-form-actions">
              <button
                type="submit"
                className="operator-primary-button"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingFareId
                  ? "Update fare"
                  : "Add fare"}
              </button>

              {editingFareId && (
                <button
                  type="button"
                  className="operator-refresh-button"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel editing
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <section className="operator-fare-list-section">
        <div className="operator-fare-list-heading">
          <div>
            <h2>Company fares</h2>
            <p>
              Fares currently associated with your transport company.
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

        {loading ? (
          <p className="operator-empty-message">
            Loading fares...
          </p>
        ) : fares.length === 0 ? (
          <p className="operator-empty-message">
            No fares have been added to your company yet.
          </p>
        ) : (
          <div className="operator-fare-table-wrapper">
            <table className="operator-fare-table">
              <thead>
                <tr>
                  <th>Route</th>
                  <th>Fare (KSh)</th>
                  <th>Last updated</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>

              <tbody>
                {fares.map((fare) => {
                  const route = getRoute(fare.route);

                  return (
                    <tr key={fare.id}>
                      <td>
                        {route
                          ? `${route.origin} → ${route.destination}`
                          : `Route #${fare.route}`}
                      </td>

                      <td>
                        {Number(fare.price_ksh).toLocaleString(
                          "en-KE",
                          {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }
                        )}
                      </td>

                      <td>
                        {fare.updated_at
                          ? new Date(
                              fare.updated_at
                            ).toLocaleString()
                          : "—"}
                      </td>

                      {canManage && (
                        <td className="operator-fare-actions">
                          <button
                            type="button"
                            className="operator-edit-button"
                            onClick={() => handleEdit(fare)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="operator-delete-button"
                            onClick={() => handleDelete(fare.id)}
                          >
                            Delete
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default OperatorFares;
