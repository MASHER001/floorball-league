// C:\Users\Vikings_masha\Desktop\FRONTEND\mywebsite\project\src\pages\HomePage.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../../style.css";

const slides = [
  { src: "/action.png", caption: "Floorball in action" },
  { src: "/lifting.png", caption: "Team lifting the trophy" },
  { src: "/trophy.png", caption: "Medals and awards" },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [form, setForm] = useState({ username: "", password: "" });
  const [message, setMessage] = useState("");

  useEffect(() => {
    const t = setInterval(() => {
      setActiveSlide((s) => (s + 1) % slides.length);
    }, 3000);
    return () => clearInterval(t);
  }, []);

  const goTo = (path) => navigate(path);

  const onSubmit = (e) => {
    e.preventDefault();
    if (form.username === "admin" && form.password === "1234") {
      setMessage("Login successful");
      navigate("/admin");
    } else {
      setMessage("Invalid credentials");
    }
  };

  return (
    <div className={darkMode ? "dark-mode" : ""}>
      <div className="header-container">
        <img src="/background.png" className="corner-logo left" />
        <h1>WELCOME TO THE FLOORBALL CHAMPIONS LEAGUE!! 🏆🏆</h1>
        <img src="/background.png" className="corner-logo right" />
      </div>

      <button onClick={() => setDarkMode((v) => !v)}>
        {darkMode ? "☀️ Light Mode" : "🌙 Dark Mode"}
      </button>

      <div className="dashboard">
        <div className="app" onClick={() => goTo("/fixtures")}>FIXTURES</div>
        <div className="app" onClick={() => goTo("/standings")}>STANDINGS</div>
        <div className="app" onClick={() => goTo("/stats")}>STATS</div>
        <div className="app" onClick={() => goTo("/news")}>NEWS UPDATES</div>
      </div>

      <div className="slideshow-container">
        <img src={slides[activeSlide].src} style={{ width: "100%" }} />
        <div className="caption">{slides[activeSlide].caption}</div>
      </div>

      <div className="card">
        <h2>Admin Login</h2>
        <form onSubmit={onSubmit}>
          <input
            type="text"
            placeholder="Admin Username"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            required
          />
          <input
            type="password"
            placeholder="Admin Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
          <button type="submit">Login</button>
          <p>{message}</p>
        </form>
      </div>
    </div>
  );
}
