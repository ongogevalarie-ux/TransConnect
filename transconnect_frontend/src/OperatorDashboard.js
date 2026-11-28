import React from "react";
import { Link } from "react-router-dom";

function OperatorDashboard({ profile }) {
  const role = profile?.role;

  const canManageSchedules = [
    "COMPANY_ADMIN",
    "OPERATIONS_MANAGER",
  ].includes(role);

  const canManageFares = [
    "COMPANY_ADMIN",
    "OPERATIONS_MANAGER",
  ].includes(role);

  const canManageBookings = [
    "COMPANY_ADMIN",
    "BOOKING_OFFICER",
    "OPERATIONS_MANAGER",
  ].includes(role);

  const canManageManifests = [
  "COMPANY_ADMIN",
  "OPERATIONS_MANAGER",
  "BOOKING_OFFICER",
].includes(role);

  const canManageStaff = role === "COMPANY_ADMIN";

  return (
    <div className="operator-dashboard">
      <div className="operator-dashboard-heading">
        <span className="operator-dashboard-kicker">
          OPERATOR WORKSPACE
        </span>

        <h1>Welcome, {profile?.company || "Transport Operator"}</h1>

        <p>
          Manage your company's transport information and services
          through Trans-Connect.
        </p>
      </div>

      <div className="operator-profile-card">
        <div>
          <span>Company</span>
          <strong>{profile?.company || "Not available"}</strong>
        </div>

        <div>
          <span>Staff account</span>
          <strong>{profile?.username || "Not available"}</strong>
        </div>

        <div>
          <span>Your role</span>
          <strong>{profile?.role_display || role || "Not available"}</strong>
        </div>
      </div>

      <h2 className="operator-section-heading">
        Company management
      </h2>

      <div className="operator-dashboard-grid">
        {canManageSchedules && (
  <div className="operator-dashboard-card">
    <h3>Travel schedules</h3>
    <p>Create and manage your company's departure schedules.</p>
    <Link
      to="/operator-schedules"
      className="operator-management-link"
    >
      Manage schedules →
    </Link>
  </div> 
  
)}
<div className="operator-dashboard-card">
  <h3>Departures</h3>
  <p>
    Create dated trips, view upcoming journeys and manage
    departure availability.
  </p>
  <Link
    to="/operator-departures"
    className="operator-management-link"
  >
    Manage departures →
  </Link>
</div>
       {canManageFares && (
  <div className="operator-dashboard-card">
    <h3>Fare management</h3>
    <p>
      Add, update and manage fares for your company's routes.
    </p>
    <Link
      to="/operator-fares"
      className="operator-management-link"
    >
      Manage fares →
    </Link>
  </div>

  

)}

        {canManageBookings && (
            <div className="operator-dashboard-card">
            <h3>Bookings</h3>
            <p>
                View passenger details, manage bookings and respond
                to booking requests.
            </p>
            <Link
                to="/operator-bookings"
                className="operator-management-link"
            >
                    Manage bookings →
                </Link>
            </div>
            
        )}
                {canManageManifests && (
            <div className="operator-dashboard-card">
            <h3>Manifests</h3>
            <p>
                 View passenger lists, allocated seats and booking
                    information for each departure.
            </p>
            <Link
                to="/operator-manifests"
                className="operator-management-link"
            >
                    Manage manifests →
                </Link>
            </div>
        )}
        <div className="operator-dashboard-card">
  <h3>Reports & Analytics</h3>

  <p>
    View booking statistics, verified revenue, popular routes
    and transport performance reports.
  </p>

  <Link
    to="/operator-reports"
    className="operator-management-link"
  >
    View reports →
  </Link>

</div>
 <div className="operator-dashboard-card">
  <h3>Notifications</h3>

  <p>
    View booking updates, payment confirmations, schedule
    notifications and company announcements.
  </p>

  <Link
    to="/operator-notifications"
    className="operator-management-link"
  >
    View notifications →
  </Link>
</div>
      </div>

      <div className="operator-dashboard-note">
        <strong>Operator account access</strong>
        <p>
          Your available management sections depend on the role
          assigned to your account.
        </p>
      </div>

      <div className="operator-dashboard-back">
        <Link to="/">Return to the public website</Link>
      </div>
    </div>
  );
}

export default OperatorDashboard;
