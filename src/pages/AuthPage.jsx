import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import GlassPanel from "../components/common/GlassPanel";
import NeonButton from "../components/common/NeonButton";
import SectionHeader from "../components/common/SectionHeader";
import { useAuth } from "../context/AuthContext";

const roleOptions = [
  {
    value: "participant",
    label: "Participant",
  },
  {
    value: "organizer",
    label: "Organizer",
  },
  {
    value: "admin",
    label: "Admin",
  },
];

export default function AuthPage() {
  const navigate = useNavigate();
  const { signIn, signUp } = useAuth();

  const [mode, setMode] = useState("login");

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "participant",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      // =========================
      // LOGIN
      // =========================
      if (mode === "login") {
        await signIn({
          email: form.email,
          password: form.password,
        });

        navigate("/dashboard");
        return;
      }

      // =========================
      // REGISTER
      // =========================
      if (form.password !== form.confirmPassword) {
        throw new Error("Passwords do not match");
      }

      const parts = form.name.trim().split(" ");
      const firstName = parts[0];
      const lastName = parts.slice(1).join(" ") || "User";

      await signUp({
        email: form.email,
        password: form.password,
        name: `${firstName} ${lastName}`,
        role: form.role,
      });

      navigate("/dashboard");
    } catch (err) {
      setError(err.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <GlassPanel className="w-full max-w-6xl overflow-hidden border border-slate-200/80 shadow-xl">
        <div className="grid grid-cols-1 xl:grid-cols-[1.05fr_1fr]">

          {/* LEFT SIDE */}
          <div className="p-10 border-r bg-gradient-to-br from-blue-50 to-white">
            <SectionHeader
              title="Identity For Every Role"
              subtitle="Sign in or create an account to continue."
            />

            <div className="mt-6 space-y-3 text-sm text-slate-600">
              <p>✔ Organizers manage events</p>
              <p>✔ Participants register easily</p>
              <p>✔ Admins control platform</p>
            </div>
          </div>

          {/* RIGHT SIDE */}
          <div className="p-10">

            {/* SWITCH */}
            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setMode("login")}
                className={`px-4 py-2 rounded ${
                  mode === "login" ? "bg-blue-600 text-white" : "bg-gray-100"
                }`}
              >
                Login
              </button>

              <button
                onClick={() => setMode("register")}
                className={`px-4 py-2 rounded ${
                  mode === "register" ? "bg-blue-600 text-white" : "bg-gray-100"
                }`}
              >
                Register
              </button>
            </div>

            <h2 className="text-2xl font-bold mb-4">
              {mode === "login" ? "Welcome back" : "Create account"}
            </h2>

            <form onSubmit={onSubmit} className="space-y-4">

              {/* NAME */}
              {mode === "register" && (
                <input
                  name="name"
                  value={form.name}
                  onChange={onChange}
                  placeholder="Full name"
                  className="w-full p-3 border rounded"
                  required
                />
              )}

              {/* EMAIL */}
              <input
                name="email"
                value={form.email}
                onChange={onChange}
                placeholder="Email"
                className="w-full p-3 border rounded"
                required
              />

              {/* ROLE */}
              {mode === "register" && (
                <select
                  name="role"
                  value={form.role}
                  onChange={onChange}
                  className="w-full p-3 border rounded"
                >
                  {roleOptions.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              )}

              {/* PASSWORD */}
              <input
                name="password"
                type="password"
                value={form.password}
                onChange={onChange}
                placeholder="Password"
                className="w-full p-3 border rounded"
                required
              />

              {/* CONFIRM PASSWORD */}
              {mode === "register" && (
                <input
                  name="confirmPassword"
                  type="password"
                  value={form.confirmPassword}
                  onChange={onChange}
                  placeholder="Confirm password"
                  className="w-full p-3 border rounded"
                  required
                />
              )}

              {/* ERROR */}
              {error && (
                <p className="text-red-500 text-sm">{error}</p>
              )}

              {/* BUTTON */}
              <NeonButton type="submit" className="w-full" disabled={submitting}>
                {submitting
                  ? "Loading..."
                  : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
              </NeonButton>
            </form>
          </div>
        </div>
      </GlassPanel>
    </div>
  );
}