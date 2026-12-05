// Replace with your actual OpenWeatherMap API key
const weatherApiKey = "3fd270ee36a9a91b1203380fa1b275d3";
const geminiApiKey = "AQ.Ab8RN6KAvhpDzlmIyoXMIE7y02hL2syh_lTNXXChAT_zIjuNGA";
// ==========================================
// 2. SELECT HTML ELEMENTS (DOM)
// ==========================================
// Weather App Elements
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const errorMessage = document.getElementById("error-message");
const weatherInfo = document.getElementById("weather-info");

const cityNameEl = document.getElementById("city-name");
const weatherIconEl = document.getElementById("weather-icon");
const temperatureEl = document.getElementById("temperature");
const descriptionEl = document.getElementById("description");
const humidityEl = document.getElementById("humidity");
const windSpeedEl = document.getElementById("wind-speed");

// AI Assistant Elements
const aiToggleBtn = document.getElementById("ai-toggle-btn");
const aiChatPanel = document.getElementById("ai-chat-panel");
const aiCloseBtn = document.getElementById("ai-close-btn");
const aiMessages = document.getElementById("ai-messages");
const aiInput = document.getElementById("ai-input");
const aiSendBtn = document.getElementById("ai-send-btn");

// Stores the currently displayed city's weather data for AI context
let currentWeatherContext = null;

// ==========================================
// 3. WEATHER API LOGIC
// ==========================================
async function getWeather(city) {
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=metric&appid=${weatherApiKey}`;

  // Set loading state on Search button
  searchBtn.textContent = "Loading...";
  searchBtn.disabled = true;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("City not found");
    }

    const data = await response.json();
    displayWeather(data);
  } catch (error) {
    showError();
  } finally {
    // Restore Search button state
    searchBtn.textContent = "Search";
    searchBtn.disabled = false;
  }
}

function displayWeather(data) {
  // Show weather section & hide error
  errorMessage.classList.add("hidden");
  weatherInfo.classList.remove("hidden");

  const windKmh = Math.round(data.wind.speed * 3.6);
  const tempRounded = Math.round(data.main.temp);

  // Update UI elements
  cityNameEl.textContent = `${data.name}, ${data.sys.country}`;
  temperatureEl.textContent = `${tempRounded}°C`;
  descriptionEl.textContent = data.weather[0].description;
  humidityEl.textContent = `${data.main.humidity}%`;
  windSpeedEl.textContent = `${windKmh} km/h`;

  const iconCode = data.weather[0].icon;
  weatherIconEl.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
  weatherIconEl.alt = data.weather[0].description;

  // Save weather context so the AI Assistant knows the current city's weather
  currentWeatherContext = {
    city: `${data.name}, ${data.sys.country}`,
    temperature: `${tempRounded}°C`,
    condition: data.weather[0].description,
    humidity: `${data.main.humidity}%`,
    windSpeed: `${windKmh} km/h`
  };
}

function showError() {
  weatherInfo.classList.add("hidden");
  errorMessage.classList.remove("hidden");
  currentWeatherContext = null;
}

// Weather Search Event Listeners
searchBtn.addEventListener("click", () => {
  const city = cityInput.value.trim();
  if (city !== "") {
    getWeather(city);
  }
});

cityInput.addEventListener("keypress", (event) => {
  if (event.key === "Enter") {
    const city = cityInput.value.trim();
    if (city !== "") {
      getWeather(city);
    }
  }
});

// ==========================================
// 4. GEMINI AI WEATHER ASSISTANT LOGIC
// ==========================================
// Toggle chat panel open/close
aiToggleBtn.addEventListener("click", () => {
  aiChatPanel.classList.toggle("hidden");
  if (!aiChatPanel.classList.contains("hidden")) {
    aiInput.focus();
  }
});

aiCloseBtn.addEventListener("click", () => {
  aiChatPanel.classList.add("hidden");
});

// Add a message bubble to the chat window
function appendMessage(text, sender) {
  const msgDiv = document.createElement("div");
  msgDiv.className = `ai-msg ${sender === "user" ? "user-msg" : "bot-msg"}`;
  msgDiv.textContent = text;
  aiMessages.appendChild(msgDiv);
  aiMessages.scrollTop = aiMessages.scrollHeight;
}

// Call Google Gemini API
async function generateAIReply(prompt) {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent";

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": geminiApiKey
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }]
          }
        ]
      })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const apiErrMsg = data.error?.message || `HTTP ${response.status}`;
      throw new Error(apiErrMsg);
    }

    const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    return aiText || "Sorry, I couldn't generate a response right now.";
  } catch (error) {
    console.error("AI Error:", error);
    return `AI Error: ${error.message}`;
  }
}

// Handle sending a user question to the AI
async function askWeatherAI(question) {
  appendMessage(question, "user");
  aiInput.value = "";
  aiSendBtn.disabled = true;

  // Show temporary "Thinking..." bubble
  const loadingDiv = document.createElement("div");
  loadingDiv.className = "ai-msg bot-msg";
  loadingDiv.textContent = "Thinking...";
  aiMessages.appendChild(loadingDiv);
  aiMessages.scrollTop = aiMessages.scrollHeight;

  // Attach live weather data if a city has been searched
  const weatherSummary = currentWeatherContext
    ? `Current weather data: City=${currentWeatherContext.city}, Temp=${currentWeatherContext.temperature}, Condition=${currentWeatherContext.condition}, Humidity=${currentWeatherContext.humidity}, Wind=${currentWeatherContext.windSpeed}.`
    : "No city has been searched yet.";

  const prompt = `${weatherSummary}\nUser question: ${question}\nGive a short, friendly, and practical response in 2-3 sentences.`;

  const reply = await generateAIReply(prompt);

  // Remove loading indicator and display AI response
  loadingDiv.remove();
  appendMessage(reply, "bot");
  aiSendBtn.disabled = false;
  aiInput.focus();
}

// AI Chat Event Listeners
aiSendBtn.addEventListener("click", () => {
  const text = aiInput.value.trim();
  if (text !== "") {
    askWeatherAI(text);
  }
});

aiInput.addEventListener("keypress", (event) => {
  if (event.key === "Enter") {
    const text = aiInput.value.trim();
    if (text !== "") {
      askWeatherAI(text);
    }
  }
});