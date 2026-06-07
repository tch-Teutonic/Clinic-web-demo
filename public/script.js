// Interactive map
const map = L.map('clinicMap').setView([50.0755, 14.4378], 15); // Prague center
L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
}).addTo(map);
L.marker([50.0755, 14.4378]).addTo(map).bindPopup('Wellness Clinic').openPopup();

// Appointment form
document.getElementById('appointmentForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = {
    name: document.getElementById('name').value,
    email: document.getElementById('email').value,
    phone: document.getElementById('phone').value,
    date: document.getElementById('date').value,
    service: document.getElementById('service').value
  };
  const res = await fetch('/api/appointments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const result = await res.json();
  document.getElementById('appointmentMsg').innerHTML = `<p style="color:green;">✅ ${result.message}</p>`;
  e.target.reset();
});

// Chat Widget
let chatHistory = [];
const chatBody = document.getElementById('chatBody');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendChat');

function appendMessage(role, text) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.innerHTML = `<div class="msg-bubble">${text}</div>`;
  chatBody.appendChild(div);
  chatBody.scrollTop = chatBody.scrollHeight;
}

async function sendChatMessage() {
  const text = chatInput.value.trim();
  if (!text) return;
  appendMessage('user', text);
  chatInput.value = '';
  const typing = appendTyping();
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, history: chatHistory })
    });
    const data = await res.json();
    removeTyping(typing);
    if (data.reply) {
      appendMessage('bot', data.reply);
      chatHistory.push({ role: 'user', content: text }, { role: 'assistant', content: data.reply });
    } else {
      appendMessage('bot', 'Sorry, I’m having trouble. Please try again later.');
    }
  } catch (err) {
    removeTyping(typing);
    appendMessage('bot', 'Connection error. Please check your network.');
  }
}

function appendTyping() {
  const div = document.createElement('div');
  div.className = 'msg bot';
  div.innerHTML = `<div class="msg-bubble">Typing...</div>`;
  chatBody.appendChild(div);
  chatBody.scrollTop = chatBody.scrollHeight;
  return div;
}
function removeTyping(el) { if (el && el.remove) el.remove(); }

sendBtn.addEventListener('click', sendChatMessage);
chatInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendChatMessage(); });

function toggleChat() {
  const widget = document.querySelector('.chat-widget');
  widget.classList.toggle('closed');
}