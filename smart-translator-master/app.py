# app.py

import streamlit as st
import requests
import urllib.parse

# Set page config
st.set_page_config(page_title="Smart Translator", page_icon="🌍", layout="centered")

# Custom CSS to improve look and feel
st.markdown("""
    <style>
    .title {
        font-size: 2.5rem;
        font-weight: 700;
        color: #1e293b;
        text-align: center;
        margin-bottom: 0.5rem;
    }
    .subtitle {
        font-size: 1.1rem;
        color: #64748b;
        text-align: center;
        margin-bottom: 2rem;
    }
    .stTextArea textarea {
        font-size: 1.1rem;
        border-radius: 8px;
    }
    div.stButton > button {
        width: 100%;
        background-color: #2563eb;
        color: white;
        font-weight: 600;
        border-radius: 8px;
        padding: 0.6rem 1rem;
        border: none;
        transition: all 0.2s ease;
    }
    div.stButton > button:hover {
        background-color: #1d4ed8;
        border: none;
    }
    </style>
""", unsafe_allow_html=True)

st.markdown('<h1 class="title">🌍 Smart Translator</h1>', unsafe_allow_html=True)
st.markdown('<p class="subtitle">Translate text instantly across dozens of languages using Google Translate</p>', unsafe_allow_html=True)

# Define supported languages
LANGUAGES = {
    "Auto-Detect": "auto",
    "English": "en",
    "Spanish": "es",
    "French": "fr",
    "German": "de",
    "Italian": "it",
    "Portuguese": "pt",
    "Chinese (Simplified)": "zh-CN",
    "Chinese (Traditional)": "zh-TW",
    "Japanese": "ja",
    "Korean": "ko",
    "Russian": "ru",
    "Hindi": "hi",
    "Arabic": "ar",
    "Dutch": "nl",
    "Greek": "el",
    "Hebrew": "he",
    "Turkish": "tr",
    "Swedish": "sv",
    "Vietnamese": "vi"
}

# Source and Target Language Selections
col1, col_mid, col2 = st.columns([4, 1, 4])

with col1:
    src_display = st.selectbox("Source Language", list(LANGUAGES.keys()), index=0, key="src_lang")
    src_lang = LANGUAGES[src_display]

with col_mid:
    st.markdown("<div style='height: 28px;'></div>", unsafe_allow_html=True)
    swap_btn = st.button("↔️", help="Swap languages")

with col2:
    # Ensure default target language is different from auto/english
    target_list = [l for l in list(LANGUAGES.keys()) if l != "Auto-Detect"]
    target_display = st.selectbox("Target Language", target_list, index=1, key="target_lang")
    target_lang = LANGUAGES[target_display]

# Handle swap logic
if swap_btn:
    if src_display != "Auto-Detect":
        # Temporary storage for swapping
        temp_src = src_display
        st.session_state.src_lang = target_display
        st.session_state.target_lang = temp_src
        st.rerun()
    else:
        st.warning("Cannot swap when source language is Auto-Detect.")

text_to_translate = st.text_area("✏️ Enter text to translate:", height=150, placeholder="Type your text here...")

def translate_text(text, sl, tl):
    try:
        url = "https://translate.googleapis.com/translate_a/single"
        params = {
            "client": "gtx",
            "sl": sl,
            "tl": tl,
            "dt": "t",
            "q": text
        }
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()
        result = response.json()
        translated_text = "".join([sentence[0] for sentence in result[0] if sentence[0]])
        return translated_text
    except Exception as e:
        return f"Error: {e}"

if st.button("🌐 Translate", key="translate_action"):
    if not text_to_translate.strip():
        st.warning("Please enter some text to translate.")
    else:
        with st.spinner("Translating..."):
            translated = translate_text(text_to_translate.strip(), src_lang, target_lang)
            
            if translated.startswith("Error:"):
                st.error(translated)
            else:
                st.markdown("### 📘 Translation")
                
                # We'll render a custom card with Copy & Speak functionality
                # Escape text for JS
                escaped_translation = translated.replace("'", "\\'").replace("\n", "\\n")
                
                html_content = f"""
                <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 10px; font-family: sans-serif; position: relative;">
                    <p id="translated-box" style="color: #0f172a; white-space: pre-wrap; font-size: 1.15rem; margin-top: 0; margin-bottom: 40px; line-height: 1.6;">{translated}</p>
                    <div style="position: absolute; bottom: 10px; right: 10px; display: flex; gap: 8px;">
                        <button onclick="copyToClipboard()" style="background: #ffffff; border: 1px solid #cbd5e1; padding: 6px 12px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 4px; font-size: 13px; color: #334155; font-weight: 500; outline: none; transition: 0.15s;">
                            📋 Copy
                        </button>
                        <button onclick="speakText()" style="background: #ffffff; border: 1px solid #cbd5e1; padding: 6px 12px; border-radius: 6px; cursor: pointer; display: flex; align-items: center; gap: 4px; font-size: 13px; color: #334155; font-weight: 500; outline: none; transition: 0.15s;">
                            🔊 Speak
                        </button>
                    </div>
                </div>
                <script>
                function copyToClipboard() {{
                    const text = `{escaped_translation}`;
                    navigator.clipboard.writeText(text).then(function() {{
                        // Temporary visual feedback
                        alert('Copied translation to clipboard!');
                    }}, function(err) {{
                        console.error('Could not copy text: ', err);
                    }});
                }}
                function speakText() {{
                    const text = `{escaped_translation}`;
                    window.speechSynthesis.cancel(); // Cancel any ongoing speech
                    const utterance = new SpeechSynthesisUtterance(text);
                    utterance.lang = '{target_lang}';
                    window.speechSynthesis.speak(utterance);
                }}
                </script>
                """
                st.components.v1.html(html_content, height=180)

