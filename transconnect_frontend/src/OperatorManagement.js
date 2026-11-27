
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import api from "./services/api";
const getOperatorLogo = (operator) => {
  const logos = {
    "easy coach": "/images/operators/easy-coach.jpg",
    "ena coach": "/images/operators/ena-coach.png",
    "guardian angel": "/images/operators/guardian-angel.png",
    "tahmeed": "/images/operators/tahmeed.avif",
  };

  return logos[operator.name?.trim().toLowerCase()] || null;
};

function OperatorManagement() {
  const [operators, setOperators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [updatingId, setUpdatingId] = useState(null);
  const [selectedOperator, setSelectedOperator] = useState(null);

  const getOperators = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("operators/");
      const data = response.data;

      setOperators(
        Array.isArray(data) ? data : data.results || []
      );
    } catch (err) {
      if (err.response?.status === 401) {
        setError("Your session has expired. Please log in again.");
      } else if (err.response?.status === 403) {
        setError("Administrator privileges are required.");
      } else {
        setError("Unable to retrieve transport companies.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getOperators();
  }, [getOperators]);

  const updateOperatorStatus = async (operatorId, newStatus) => {
    try {
      setUpdatingId(operatorId);
      setError("");

      await api.patch(`operators/${operatorId}/`, {
        status: newStatus,
      });

      await getOperators();

      setSelectedOperator(current =>
        current?.id === operatorId
          ? { ...current, status: newStatus }
          : current
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to update the operator status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const statistics = useMemo(() => ({
    total: operators.length,
    pending: operators.filter(o => o.status === "pending").length,
    active: operators.filter(o => o.status === "active").length,
    rejected: operators.filter(o => o.status === "rejected").length,
    inactive: operators.filter(o => o.status === "inactive").length,
  }), [operators]);

  const filteredOperators = useMemo(() => {
    return operators.filter(operator => {
      const term = search.toLowerCase();

      const matchesSearch =
        operator.name?.toLowerCase().includes(term) ||
        operator.contact?.toLowerCase().includes(term) ||
        String(operator.id).includes(term);

      const matchesStatus =
        statusFilter === "ALL" ||
        operator.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [operators, search, statusFilter]);

  const getStatusLabel = status => {
    const labels = {
      pending: "Pending Approval",
      active: "Active",
      rejected: "Rejected",
      inactive: "Inactive",
    };

    return labels[status] || status;
  };

  const getInitials = name => {
    return (name || "TC")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map(word => word[0])
      .join("")
      .toUpperCase();
  };

  const getNextAction = operator => {
    switch (operator.status) {
      case "pending":
        return (
          <>
            <button
              className="tc-operator-approve"
              disabled={updatingId === operator.id}
              onClick={() =>
                updateOperatorStatus(operator.id, "active")
              }
            >
              Approve
            </button>

            <button
              className="tc-operator-reject"
              disabled={updatingId === operator.id}
              onClick={() =>
                updateOperatorStatus(operator.id, "rejected")
              }
            >
              Reject
            </button>
          </>
        );

      case "active":
        return (
          <button
            className="tc-operator-reject"
            disabled={updatingId === operator.id}
            onClick={() =>
              updateOperatorStatus(operator.id, "inactive")
            }
          >
            Deactivate
          </button>
        );

      case "inactive":
        return (
          <button
            className="tc-operator-approve"
            disabled={updatingId === operator.id}
            onClick={() =>
              updateOperatorStatus(operator.id, "active")
            }
          >
            Activate
          </button>
        );

      default:
        return <span className="tc-operator-no-action">No action</span>;
    }
  };

  return (
    <section className="tc-admin-section tc-operator-management">

      {/* Section heading */}
      <div className="tc-admin-section-heading">
        <div>
          <span className="tc-admin-eyebrow">
            COMPANY MANAGEMENT
          </span>

          <h2>Operator management</h2>

          <p>
            Review registrations and manage transport companies.
          </p>
        </div>

        <button
          className="tc-admin-refresh"
          onClick={getOperators}
          disabled={loading}
        >
          {loading ? "Loading..." : "↻ Refresh"}
        </button>
      </div>

      {/* Statistics */}
      <div className="tc-operator-statistics">
        <div className="tc-operator-stat">
          <span>Total operators</span>
          <strong>{statistics.total}</strong>
        </div>

        <div className="tc-operator-stat pending">
          <span>Pending approval</span>
          <strong>{statistics.pending}</strong>
        </div>

        <div className="tc-operator-stat active">
          <span>Active operators</span>
          <strong>{statistics.active}</strong>
        </div>

        <div className="tc-operator-stat rejected">
          <span>Rejected</span>
          <strong>{statistics.rejected}</strong>
        </div>

        <div className="tc-operator-stat inactive">
          <span>Inactive</span>
          <strong>{statistics.inactive}</strong>
        </div>
      </div>

      {error && (
        <div className="tc-admin-error">
          {error}
        </div>
      )}

      {/* Search and filters */}
      <div className="tc-operator-toolbar">
        <input
          type="search"
          placeholder="Search company name, contact or ID..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All statuses</option>
          <option value="pending">Pending approval</option>
          <option value="active">Active</option>
          <option value="rejected">Rejected</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Operator table */}
      {loading ? (
        <div className="tc-operator-empty">
          Loading transport companies...
        </div>
      ) : filteredOperators.length === 0 ? (
        <div className="tc-operator-empty">
          <strong>No companies found</strong>
          <p>Try changing your search or status filter.</p>
        </div>
      ) : (
        <div className="tc-operator-table-container">
          <table className="tc-operator-table">
            <thead>
              <tr>
                <th>Transport company</th>
                <th>Operator ID</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredOperators.map(operator => (
                <tr key={operator.id}>
                  <td>
                    <div className="tc-operator-company">
                      <div className="tc-operator-logo">
                    {getOperatorLogo(operator) ? (
    <img
      src={getOperatorLogo(operator)}
      alt={`${operator.name} logo`}
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
    />
  ) : (
    operator.name?.charAt(0).toUpperCase()
  )}
</div>

                      <div className="tc-operator-company-info">
                        <strong>{operator.name}</strong>
                        <small>Transport operator</small>
                      </div>
                    </div>
                  </td>

                  <td>
                    <span className="tc-operator-id">
                      #{operator.id}
                    </span>
                  </td>

                  <td>
                    {operator.contact || "Not provided"}
                  </td>

                  <td>
                    <span
                      className={`tc-operator-status status-${operator.status}`}
                    >
                      <span className="tc-operator-status-dot"></span>
                      {getStatusLabel(operator.status)}
                    </span>
                  </td>

                  <td>
                    <div className="tc-operator-table-actions">
                      <button
                        className="tc-operator-details-btn"
                        onClick={() => setSelectedOperator(operator)}
                      >
                        View details
                      </button>

                      {updatingId === operator.id
                        ? <span>Updating...</span>
                        : getNextAction(operator)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="tc-operator-table-footer">
        Showing {filteredOperators.length} of {operators.length} operators
      </div>

      {/* Company details modal */}
      {selectedOperator && (
        <div
          className="tc-operator-modal-overlay"
          onClick={() => setSelectedOperator(null)}
        >
          <div
            className="tc-operator-modal"
            onClick={e => e.stopPropagation()}
          >
            <div className="tc-operator-modal-header">
              <div>
                <span className="tc-admin-eyebrow">
                  COMPANY PROFILE
                </span>
                <h2>Operator details</h2>
              </div>

              <button
                className="tc-operator-modal-close"
                onClick={() => setSelectedOperator(null)}
                aria-label="Close company details"
              >
                ×
              </button>
            </div>

            <div className="tc-operator-profile">
             <div className="tc-operator-profile-logo">
                {getOperatorLogo(selectedOperator) ? (
            <img
                src={getOperatorLogo(selectedOperator)}
                alt={`${selectedOperator.name} logo`}
                onError={(e) => {
                e.currentTarget.style.display = "none";
                }}
            />
                ) : (
            selectedOperator.name?.charAt(0).toUpperCase()
            )}
            </div>

              <div>
                <h3>{selectedOperator.name}</h3>

                <span
                  className={`tc-operator-status status-${selectedOperator.status}`}
                >
                  <span className="tc-operator-status-dot"></span>
                  {getStatusLabel(selectedOperator.status)}
                </span>
              </div>
            </div>

            <div className="tc-operator-details-grid">
              <div className="tc-operator-detail-item">
                <span>Platform operator ID</span>
                <strong>#{selectedOperator.id}</strong>
              </div>

              <div className="tc-operator-detail-item">
                <span>Contact information</span>
                <strong>
                  {selectedOperator.contact || "Not provided"}
                </strong>
              </div>

              <div className="tc-operator-detail-item full">
                <span>Company description</span>
                <p>
                  {selectedOperator.description ||
                    "No company description provided."}
                </p>
              </div>

              <div className="tc-operator-detail-item full">
                <span>Booking website</span>

                {selectedOperator.booking_url ? (
                  <a
                    href={selectedOperator.booking_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {selectedOperator.booking_url}
                  </a>
                ) : (
                  <strong>Not provided</strong>
                )}
              </div>
            </div>

            <div className="tc-operator-modal-footer">
              <button
                className="tc-operator-details-btn"
                onClick={() => setSelectedOperator(null)}
              >
                Close
              </button>

              {updatingId === selectedOperator.id
                ? <span>Updating...</span>
                : getNextAction(selectedOperator)}
            </div>
          </div>
        </div>
      )}

    </section>
  );
}

export default OperatorManagement;
