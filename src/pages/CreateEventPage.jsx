import { useState } from "react";
import { useNavigate } from "react-router-dom";
import GlassPanel from "../components/common/GlassPanel";
import NeonButton from "../components/common/NeonButton";
import SectionHeader from "../components/common/SectionHeader";
import { useAuth } from "../context/AuthContext";
import { createEvent } from "../lib/api";

export default function CreateEventPage() {
  const { token, user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "",
    description: "",
    location: "",
    capacity: 100,
    eventDate: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const onChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (!token) {
        throw new Error("You are not logged in");
      }

      const eventDate = new Date(form.eventDate);
      if (isNaN(eventDate.getTime())) {
        throw new Error("Invalid date");
      }

      if (eventDate < new Date()) {
        throw new Error("Event date must be in the future");
      }

      const capacity = Number(form.capacity);
      if (!Number.isInteger(capacity) || capacity <= 0) {
        throw new Error("Capacity must be > 0");
      }

      await createEvent(token, {
        title: form.title.trim(),
        description: form.description.trim(),
        location: form.location.trim(),
        capacity,
        eventDate: eventDate.toISOString(),
      });

      navigate("/events");
    } catch (err) {
      setError(err?.message || "Failed to create event");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <SectionHeader
        title="Create Event"
        subtitle="Create a new event in draft mode"
      />

      {user?.role !== "organizer" && user?.role !== "admin" ? (
        <GlassPanel className="p-5">
          <p>Only organizer or admin can create events.</p>
        </GlassPanel>
      ) : (
        <GlassPanel className="p-5">
          <form onSubmit={onSubmit} className="grid gap-4">

            <input
              name="title"
              value={form.title}
              onChange={onChange}
              placeholder="Title"
              required
            />

            <textarea
              name="description"
              value={form.description}
              onChange={onChange}
              placeholder="Description"
              required
            />

            <input
              name="location"
              value={form.location}
              onChange={onChange}
              placeholder="Location"
              required
            />

            <input
              name="capacity"
              type="number"
              value={form.capacity}
              onChange={onChange}
              required
            />

            <input
              name="eventDate"
              type="datetime-local"
              value={form.eventDate}
              onChange={onChange}
              required
            />

            {error && (
              <div className="text-red-600 text-sm">{error}</div>
            )}

            <NeonButton type="submit" disabled={submitting}>
              {submitting ? "Creating..." : "Create Event"}
            </NeonButton>

          </form>
        </GlassPanel>
      )}
    </section>
  );
}