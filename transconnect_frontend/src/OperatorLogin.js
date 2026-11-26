import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import operatorApi, {
  clearOperatorSession,
} from "./services/operatorApi";
import "./OperatorPortal.css";

function OperatorLogin({ onLogin }) {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    username: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const getErrorMessage = (err) => {
    const data = err.response?.data;

    if (!data) {
      return "Unable to connect to the server. Please try again.";
    }

    if (typeof data.detail === "string") {
      return data.detail;
    }

    if (typeof data.error === "string") {
      return data.error;
    }

    if (Array.isArray(data.non_field_errors)) {
      return data.non_field_errors.join(" ");
    }

    if (typeof data === "string") {
      return data;
    }

    return "Login failed. Check your details and try again.";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setLoading(true);

    // Remove any previous operator session before attempting login.
    clearOperatorSession();

    try {
      // Step 1: Authenticate the account.
      const loginResponse = await operatorApi.post("auth/login/", {
        username: formData.username.trim(),
        password: formData.password,
      });

      const { access, refresh } = loginResponse.data;

      if (!access || !refresh) {
        throw new Error("The login response did not contain valid tokens.");
      }

      // Step 2: Store tokens using operator-specific keys.
      localStorage.setItem("operator_access_token", access);
      localStorage.setItem("operator_refresh_token", refresh);
      localStorage.setItem(
        "operator_username",
        formData.username.trim()
      );

      // Step 3: Verify that this account belongs to an active operator.
      const profileResponse = await operatorApi.get(
        "auth/operator/me/"
      );

      const profile = profileResponse.data;

      // Step 4: Save the verified operator profile.
      localStorage.setItem(
        "operator_profile",
        JSON.stringify(profile)
      );

      // Notify App.js that operator login succeeded.
      if (onLogin) {
        onLogin(profile);
      }

      // Step 5: Open the operator dashboard.
      navigate("/operator-dashboard");

    } catch (err) {
      clearOperatorSession();

      setError(
        err.message?.includes("tokens")
          ? err.message
          : getErrorMessage(err)
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="operator-login-page">
      <div className="operator-login-card">
        <div className="operator-login-brand">
          <div className="operator-brand-icon">TC</div>

          <div>
            <h1>Trans-Connect</h1>
            <p>Operator Portal</p>
          </div>
        </div>

        <div className="operator-login-heading">
          <h2>Welcome back</h2>
          <p>
            Sign in to manage your company's transport services.
          </p>
        </div>

        {error && (
          <div className="operator-login-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="operator-form-group">
            <label htmlFor="operator-username">
              Username
            </label>

            <input
              id="operator-username"
              type="text"
              name="username"
              value={formData.username}
              onChange={handleChange}
              placeholder="Enter your operator username"
              autoComplete="username"
              required
            />
          </div>

          <div className="operator-form-group">
            <label htmlFor="operator-password">
              Password
            </label>

            <input
              id="operator-password"
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            className="operator-login-button"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign in to Operator Portal"}
          </button>
        </form>

        <div className="operator-login-footer">
          <p>
            Are you a passenger?{" "}
            <Link to="/login">Passenger login</Link>
          </p>

          <p>
            <Link to="/">Return to Trans-Connect</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default OperatorLogin;