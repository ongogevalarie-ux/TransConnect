
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "./services/api";
import "./AITravelAssistant.css";

const getLocalDateString = () => {
  const today = new Date();
  const offset = today.getTimezoneOffset();

  return new Date(today.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const getTomorrowDateString = () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const offset = tomorrow.getTimezoneOffset();

  return new Date(tomorrow.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};
function AITravelAssistant() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState(
  getTomorrowDateString()
);

  const [messages, setMessages] = useState([
    {
      type: "assistant",
      text: "Hello! I'm your Trans-Connect AI Travel Assistant. Tell me where you want to travel, and I'll help you find suitable journeys.",
    },
  ]);

  const navigate = useNavigate();

  const formatFare = (fare) => {
    const amount = Number(fare);

    return Number.isFinite(amount)
      ? amount.toLocaleString("en-KE", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : fare;
  };

  const formatDate = (date) => {
    if (!date) return "Not available";

    return new Date(`${date}T00:00:00`).toLocaleDateString(
      "en-KE",
      {
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const userQuestion = question.trim();

    if (!userQuestion || loading) return;

    setMessages((previous) => [
      ...previous,
      { type: "user", text: userQuestion },
    ]);

    setQuestion("");
    setLoading(true);

    try {
      const response = await api.post("search/assistant/", {
         question: userQuestion,
         travel_date: selectedDate,
    });

      const data = response.data;

      setMessages((previous) => [
        ...previous,
        {
          type: "assistant",
          text: data.message || "Here are your matching journeys.",
          recommendations: data.recommendations || [],
          preferences: data.preferences || {},
        },
      ]);

    } catch (error) {
      console.error("AI assistant error:", error);

      const errorMessage =
        error.response?.data?.error ||
        error.response?.data?.detail ||
        "Sorry, I couldn't process your request. Please try again.";

      setMessages((previous) => [
        ...previous,
        {
          type: "assistant",
          text: errorMessage,
        },
      ]);

    } finally {
      setLoading(false);
    }
  };

  const handleBooking = (journey) => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      navigate("/login");
      return;
    }

    if (!journey.departure_id) {
      alert(
        "This journey does not have a valid dated departure. Please search again."
      );
      return;
    }

    navigate(`/book/${journey.schedule_id}`, {
      state: { journey },
    });
  };

  return (
    <div className="tc-ai-page">
      <div className="tc-ai-container">

        <div className="tc-ai-heading">
          <span className="tc-ai-eyebrow">
            SMART TRAVEL ASSISTANCE
          </span>

          <h1>AI Travel Assistant</h1>

          <p>
            Describe your travel plans naturally.
            Get journey recommendations from Trans-Connect.
          </p>
        </div>

        <div className="tc-ai-chat">

          <div className="tc-ai-chat-header">
            <div className="tc-ai-avatar">AI</div>

            <div>
              <h2>Trans-Connect Assistant</h2>
              <span>Journey recommendation service</span>
            </div>

            <span className="tc-ai-status">
              <span></span>
              Ready
            </span>
          </div>

          <div className="tc-ai-messages">

            {messages.map((message, index) => (
              <div
                key={index}
                className={`tc-ai-message-row ${
                  message.type === "user" ? "user-message" : ""
                }`}
              >
                {message.type === "assistant" && (
                  <div className="tc-ai-small-avatar">AI</div>
                )}

                <div className="tc-ai-message-content">

                  <div className="tc-ai-bubble">
                    {message.text}
                  </div>

                  {message.preferences?.travel_date && (
                    <p className="tc-ai-date-note">
                      Showing departures for:{" "}
                      {formatDate(message.preferences.travel_date)}
                    </p>
                  )}

                  {message.recommendations?.length > 0 && (
                    <div className="tc-ai-recommendations">

                      <h3>
                        Recommended journeys (
                        {message.recommendations.length})
                      </h3>

                      {message.recommendations.map((journey) => (
                        <div
                          className="tc-ai-journey"
                          key={journey.departure_id}
                        >

                          <div className="tc-ai-journey-top">
                            <div>
                              <h4>{journey.operator}</h4>
                              <span>{journey.route}</span>
                            </div>

                            <strong>
                              KSh {formatFare(journey.fare)}
                            </strong>
                          </div>

                          <div className="tc-ai-journey-date">
                            <p>
                              <strong>Travel date:</strong>{" "}
                              {formatDate(journey.travel_date)}
                            </p>

                            <p>
                              <strong>Arrival date:</strong>{" "}
                              {formatDate(journey.arrival_date)}
                            </p>
                          </div>

                          <div className="tc-ai-journey-times">
                            <div>
                              <small>DEPARTURE</small>
                              <strong>
                                {journey.departure_time}
                              </strong>
                            </div>

                            <span>→</span>

                            <div>
                              <small>ARRIVAL</small>
                              <strong>
                                {journey.arrival_time}
                              </strong>
                            </div>
                          </div>

                          {journey.recommendation_reasons?.length > 0 && (
                            <div className="tc-ai-reasons">
                              {journey.recommendation_reasons.map(
                                (reason, reasonIndex) => (
                                  <span key={reasonIndex}>
                                    ✓ {reason}
                                  </span>
                                )
                              )}
                            </div>
                          )}

                          <button
                            type="button"
                            className="tc-ai-book-button"
                            onClick={() => handleBooking(journey)}
                            disabled={!journey.departure_id}
                          >
                            Book this journey →
                          </button>

                        </div>
                      ))}
                    </div>
                  )}

                </div>
              </div>
            ))}

            {loading && (
              <div className="tc-ai-loading">
                <div className="tc-ai-small-avatar">AI</div>
                <div className="tc-ai-bubble">
                  Finding suitable journeys...
                </div>
              </div>
            )}

          </div>
        <div className="tc-ai-date-selector">
  <label htmlFor="ai-travel-date">
    Select your travel date
  </label>

  <input
    id="ai-travel-date"
    type="date"
    value={selectedDate}
    min={getLocalDateString()}
    onChange={(e) => setSelectedDate(e.target.value)}
  />

  <p>
    The assistant will search for journeys on your selected date.
  </p>
</div>
          <form
            className="tc-ai-input-form"
            onSubmit={handleSubmit}
          >
            <input
              type="text"
              placeholder="e.g. Find me a cheap bus from Nairobi to Kisumu tomorrow morning"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={loading}
            />

            <button
              type="submit"
              disabled={loading || !question.trim()}
            >
              {loading ? "Sending..." : "Send"}
            </button>
          </form>

          <p className="tc-ai-disclaimer">
            Recommendations are based on transport information
            currently stored in Trans-Connect. They do not independently
            confirm availability with the transport operator.
          </p>

        </div>

        <div className="tc-ai-examples">
          <h3>Try asking</h3>

          <button
            type="button"
            onClick={() =>
              setQuestion(
                "Find me a cheap bus from Nairobi to Kisumu tomorrow"
              )
            }
          >
            Find a cheap bus from Nairobi to Kisumu
          </button>

          <button
            type="button"
            onClick={() =>
              setQuestion(
                "Show me morning buses from Nairobi to Kisumu tomorrow"
              )
            }
          >
            Show me morning journeys
          </button>

          <button
            type="button"
            onClick={() =>
              setQuestion(
                "Find me a bus from Nairobi to Kisumu below KSh 1800 tomorrow"
              )
            }
          >
            Find journeys below KSh 1,800
          </button>
        </div>

      </div>
    </div>
  );
}

export default AITravelAssistant;
