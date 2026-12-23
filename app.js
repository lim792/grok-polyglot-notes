(() => {
  const API_BASE = "https://api.x.ai/v1";
  const STT_MODEL = "grok-voice-transcribe-2.0";
  const CHAT_MODEL = "grok-4.7";
  const KEY_STORAGE = "gpn.apiKey";
  const HISTORY_STORAGE = "gpn.history";
  const MAX_RECORD_MS = 3 * 60 * 1000;
  const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

  const TTS_LANGUAGES = [
    { code: "en", name: "English", speech: "en-GB" },
    { code: "ar-EG", name: "Arabic (Egypt)", speech: "ar-EG", rtl: true },
    { code: "ar-SA", name: "Arabic (Saudi Arabia)", speech: "ar-SA", rtl: true },
    { code: "ar-AE", name: "Arabic (UAE)", speech: "ar-AE", rtl: true },
    { code: "bn", name: "Bengali", speech: "bn-BD" },
    { code: "zh", name: "Chinese (Simplified)", speech: "zh-CN" },
    { code: "fr", name: "French", speech: "fr-FR" },
    { code: "de", name: "German", speech: "de-DE" },
    { code: "hi", name: "Hindi", speech: "hi-IN" },
    { code: "id", name: "Indonesian", speech: "id-ID" },
    { code: "it", name: "Italian", speech: "it-IT" },
    { code: "ja", name: "Japanese", speech: "ja-JP" },
    { code: "ko", name: "Korean", speech: "ko-KR" },
    { code: "pt-BR", name: "Portuguese (Brazil)", speech: "pt-BR" },
    { code: "pt-PT", name: "Portuguese (Portugal)", speech: "pt-PT" },
    { code: "ru", name: "Russian", speech: "ru-RU" },
    { code: "es-MX", name: "Spanish (Mexico)", speech: "es-MX" },
    { code: "es-ES", name: "Spanish (Spain)", speech: "es-ES" },
    { code: "tr", name: "Turkish", speech: "tr-TR" },
    { code: "vi", name: "Vietnamese", speech: "vi-VN" },
  ];

  const VOICES = [
    { id: "eve", name: "Eve — energetic, British accent" },
    { id: "ara", name: "Ara — warm and friendly" },
    { id: "rex", name: "Rex — confident and clear" },
    { id: "sal", name: "Sal — smooth and balanced" },
    { id: "leo", name: "Leo — authoritative, British accent" },
  ];

  const LANG_NAMES = {
    en: "English",
    ar: "Arabic",
    "ar-eg": "Arabic (Egypt)",
    "ar-sa": "Arabic (Saudi Arabia)",
    "ar-ae": "Arabic (UAE)",
    bn: "Bengali",
    zh: "Chinese",
    fr: "French",
    de: "German",
    hi: "Hindi",
    id: "Indonesian",
    it: "Italian",
    ja: "Japanese",
    ko: "Korean",
    pt: "Portuguese",
    "pt-br": "Portuguese (Brazil)",
    "pt-pt": "Portuguese (Portugal)",
    ru: "Russian",
    es: "Spanish",
    "es-mx": "Spanish (Mexico)",
    "es-es": "Spanish (Spain)",
    tr: "Turkish",
    vi: "Vietnamese",
  };

  const els = {
    modeBadge: document.getElementById("mode-badge"),
    demoBanner: document.getElementById("demo-banner"),
    openSettings: document.getElementById("open-settings"),
    dialog: document.getElementById("settings-dialog"),
    apiKey: document.getElementById("api-key"),
    saveKey: document.getElementById("save-key"),
    clearKey: document.getElementById("clear-key"),
    recordBtn: document.getElementById("record-btn"),
    recordLabel: document.getElementById("record-label"),
    timer: document.getElementById("timer"),
    fileInput: document.getElementById("file-input"),
    sampleList: document.getElementById("sample-list"),
    noteStatus: document.getElementById("note-status"),
    emptyState: document.getElementById("empty-state"),
    noteView: document.getElementById("note-view"),
    demoLabel: document.getElementById("demo-label"),
    detectedLang: document.getElementById("detected-lang"),
    durationChip: document.getElementById("duration-chip"),
    originalTranscript: document.getElementById("original-transcript"),
    transcript: document.getElementById("transcript"),
    summary: document.getElementById("summary"),
    actionItems: document.getElementById("action-items"),
    listenerLang: document.getElementById("listener-lang"),
    voiceId: document.getElementById("voice-id"),
    playbackNote: document.getElementById("playback-note"),
    playBtn: document.getElementById("play-btn"),
    stopBtn: document.getElementById("stop-btn"),
    downloadBtn: document.getElementById("download-btn"),
    player: document.getElementById("player"),
    historyList: document.getElementById("history-list"),
    historyEmpty: document.getElementById("history-empty"),
    clearHistory: document.getElementById("clear-history"),
    toast: document.getElementById("toast"),
  };

  const state = {
    apiKey: localStorage.getItem(KEY_STORAGE) || "",
    note: null,
    history: loadHistory(),
    recorder: null,
    chunks: [],
    stream: null,
    startedAt: 0,
    timerId: 0,
    stopTimerId: 0,
    objectUrl: "",
    busy: false,
  };

  function loadHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem(HISTORY_STORAGE) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    localStorage.setItem(HISTORY_STORAGE, JSON.stringify(state.history.slice(0, 30)));
  }

  function isLive() {
    return Boolean(state.apiKey);
  }

  function toast(message) {
    els.toast.hidden = false;
    els.toast.textContent = message;
    clearTimeout(toast._id);
    toast._id = setTimeout(() => {
      els.toast.hidden = true;
    }, 4200);
  }

  function setStatus(message) {
    els.noteStatus.textContent = message;
  }

  function languageName(code) {
    if (!code) return "Unknown";
    const key = String(code).toLowerCase();
    return LANG_NAMES[key] || code;
  }

  function ttsMeta(code) {
    return TTS_LANGUAGES.find((item) => item.code === code) || TTS_LANGUAGES[0];
  }

  function formatTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = String(Math.floor(total / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function formatDuration(seconds) {
    if (!seconds && seconds !== 0) return "";
    return `${Number(seconds).toFixed(1)} s`;
  }

  function updateMode() {
    const live = isLive();
    els.modeBadge.dataset.mode = live ? "live" : "demo";
    els.modeBadge.textContent = live ? "Live mode" : "Demo mode";
    els.demoBanner.hidden = live;
  }

  function fillPickers() {
    els.listenerLang.innerHTML = TTS_LANGUAGES.map(
      (lang) => `<option value="${lang.code}">${lang.name}</option>`
    ).join("");
    els.voiceId.innerHTML = VOICES.map(
      (voice) => `<option value="${voice.id}">${voice.name}</option>`
    ).join("");
    els.listenerLang.value = "en";
    els.voiceId.value = "eve";
  }

  function renderSamples() {
    els.sampleList.innerHTML = "";
    (window.POLYGLOT_SAMPLES || []).forEach((sample) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.sampleId = sample.id;
      btn.innerHTML = `<strong>${sample.title}</strong><small>${sample.sourceLangName} · demo sample</small>`;
      btn.addEventListener("click", () => openSample(sample.id, { scroll: true }));
      li.appendChild(btn);
      els.sampleList.appendChild(li);
    });
  }

  function renderHistory() {
    els.historyList.innerHTML = "";
    els.historyEmpty.hidden = state.history.length > 0;
    state.history.forEach((note) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.noteId = note.id;
      const when = new Date(note.createdAt).toLocaleString();
      btn.innerHTML = `<strong>${escapeHtml(note.title)}</strong><small>${escapeHtml(
        languageName(note.sourceLang)
      )} · ${when}${note.demo ? " · demo" : ""}</small>`;
      btn.addEventListener("click", () => openHistory(note.id));
      li.appendChild(btn);
      els.historyList.appendChild(li);
    });
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function markCurrent(selector, attr, value) {
    document.querySelectorAll(selector).forEach((node) => {
      node.setAttribute("aria-current", node.dataset[attr] === value ? "true" : "false");
    });
  }

  function currentTranslation() {
    const note = state.note;
    if (!note) return null;
    const lang = els.listenerLang.value;
    if (note.translations && note.translations[lang]) return note.translations[lang];
    if (note.liveTranslation && note.liveTranslation.language === lang) {
      return note.liveTranslation;
    }
    return {
      transcript: note.transcript,
      summary: note.summary,
      actionItems: note.actionItems,
    };
  }

  function renderNote() {
    const note = state.note;
    if (!note) {
      els.emptyState.hidden = false;
      els.noteView.hidden = true;
      return;
    }
    els.emptyState.hidden = true;
    els.noteView.hidden = false;
    els.demoLabel.hidden = !note.demo;
    els.detectedLang.textContent = languageName(note.sourceLang);
    if (note.duration) {
      els.durationChip.hidden = false;
      els.durationChip.textContent = formatDuration(note.duration);
    } else {
      els.durationChip.hidden = true;
    }

    const view = currentTranslation();
    const meta = ttsMeta(els.listenerLang.value);
    const dir = meta.rtl ? "rtl" : "ltr";
    const source = String(note.sourceLang || "").toLowerCase();
    els.originalTranscript.dir = source.startsWith("ar") ? "rtl" : "ltr";
    els.originalTranscript.textContent = note.transcript || "";
    els.transcript.dir = dir;
    els.summary.dir = dir;
    els.actionItems.dir = dir;
    els.transcript.textContent = view.transcript || "";
    els.summary.textContent = view.summary || "";
    els.actionItems.innerHTML = "";
    (view.actionItems || []).forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      els.actionItems.appendChild(li);
    });

    if (note.demo || !isLive()) {
      els.playbackNote.textContent =
        "Demo playback uses your browser’s speech synthesis, labelled as demo. Live Grok Text to Speech needs an API key.";
    } else {
      els.playbackNote.textContent =
        "Play uses Grok Text to Speech in the listener language and chosen voice.";
    }
  }

  function rememberNote(note) {
    const stored = {
      id: note.id,
      title: note.title,
      demo: Boolean(note.demo),
      sourceLang: note.sourceLang,
      duration: note.duration || null,
      transcript: note.transcript,
      summary: note.summary,
      actionItems: note.actionItems || [],
      translations: note.translations || null,
      createdAt: note.createdAt || Date.now(),
      audio: note.audio || "",
    };
    state.history = [stored, ...state.history.filter((item) => item.id !== stored.id)].slice(0, 30);
    saveHistory();
    renderHistory();
  }

  function openSample(id, options = {}) {
    const sample = (window.POLYGLOT_SAMPLES || []).find((item) => item.id === id);
    if (!sample) return;
    stopPlayback();
    state.note = {
      ...sample,
      createdAt: Date.now(),
      title: sample.title,
    };
    renderNote();
    rememberNote(state.note);
    markCurrent("[data-sample-id]", "sampleId", id);
    markCurrent("[data-note-id]", "noteId", sample.id);
    setStatus(`Demo sample loaded: ${sample.title}. Detected language: ${sample.sourceLangName}.`);
    if (options.scroll) {
      document.getElementById("note-heading").scrollIntoView({ block: "start" });
    }
  }

  function openHistory(id) {
    const note = state.history.find((item) => item.id === id);
    if (!note) return;
    stopPlayback();
    state.note = { ...note };
    renderNote();
    markCurrent("[data-note-id]", "noteId", id);
    markCurrent("[data-sample-id]", "sampleId", id);
    setStatus(`Opened saved note: ${note.title}.`);
    document.getElementById("note-heading").scrollIntoView({ block: "start" });
  }

  function spokenText() {
    const view = currentTranslation();
    if (!view) return "";
    const actions = (view.actionItems || []).map((item) => item).join(". ");
    return [view.transcript, view.summary, actions].filter(Boolean).join(" ");
  }

  function pickSpeechVoice(langCode) {
    const voices = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    const wanted = ttsMeta(langCode).speech.toLowerCase();
    const prefix = wanted.split("-")[0];
    return (
      voices.find((voice) => voice.lang.toLowerCase() === wanted) ||
      voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix)) ||
      null
    );
  }

  function stopPlayback() {
    if (window.speechSynthesis) speechSynthesis.cancel();
    els.player.pause();
    els.player.removeAttribute("src");
    els.player.hidden = true;
    if (state.objectUrl) {
      URL.revokeObjectURL(state.objectUrl);
      state.objectUrl = "";
    }
  }

  async function playNote() {
    if (!state.note) return;
    stopPlayback();
    if (state.note.demo || !isLive()) {
      if (!window.speechSynthesis) {
        toast("This browser cannot speak the demo note.");
        return;
      }
      const utterance = new SpeechSynthesisUtterance(spokenText());
      utterance.lang = ttsMeta(els.listenerLang.value).speech;
      const voice = pickSpeechVoice(els.listenerLang.value);
      if (voice) utterance.voice = voice;
      utterance.rate = 1;
      speechSynthesis.speak(utterance);
      setStatus("Playing demo speech in the listener language.");
      return;
    }

    try {
      setBusy(true, "Generating Grok speech…");
      const blob = await synthesizeSpeech(spokenText(), els.listenerLang.value, els.voiceId.value);
      state.objectUrl = URL.createObjectURL(blob);
      els.player.src = state.objectUrl;
      els.player.hidden = false;
      await els.player.play();
      setStatus("Playing Grok Text to Speech.");
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusy(false);
    }
  }

  async function downloadAudio() {
    if (!state.note) return;
    if (state.note.demo || !isLive()) {
      if (state.note.audio) {
        const link = document.createElement("a");
        link.href = state.note.audio;
        link.download = `${state.note.id}-demo.mp3`;
        link.click();
        toast("Downloaded the demo sample recording.");
        return;
      }
      toast("Demo download uses the bundled sample recording. Live Grok audio needs an API key.");
      return;
    }
    try {
      setBusy(true, "Preparing download…");
      const blob = await synthesizeSpeech(spokenText(), els.listenerLang.value, els.voiceId.value);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `polyglot-note-${els.listenerLang.value}.mp3`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusy(false);
    }
  }

  function setBusy(busy, message) {
    state.busy = busy;
    els.playBtn.disabled = busy;
    els.downloadBtn.disabled = busy;
    els.recordBtn.disabled = busy && els.recordBtn.getAttribute("aria-pressed") !== "true";
    if (message) setStatus(message);
  }

  function corsMessage() {
    return "The browser blocked the request to api.x.ai (often a CORS or network issue). This static app has no proxy. Try again later, or run the same files locally. Demo mode still works without a key.";
  }

  function handleApiError(error) {
    const message = error && error.message ? error.message : "Something went wrong.";
    setStatus(message);
    toast(message);
  }

  async function apiFetch(path, options) {
    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, options);
    } catch (error) {
      const wrapped = new Error(corsMessage());
      wrapped.cause = error;
      throw wrapped;
    }
    return response;
  }

  async function readError(response) {
    try {
      const data = await response.json();
      return data.error || data.message || data.code || `Request failed (${response.status})`;
    } catch {
      return `Request failed (${response.status})`;
    }
  }

  async function transcribe(blob, filename) {
    const form = new FormData();
    form.append("model", STT_MODEL);
    form.append("file", blob, filename);
    const response = await apiFetch("/stt", {
      method: "POST",
      headers: { Authorization: `Bearer ${state.apiKey}` },
      body: form,
    });
    if (!response.ok) throw new Error(await readError(response));
    return response.json();
  }

  function extractJson(text) {
    const trimmed = String(text || "").trim();
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("The chat model did not return JSON.");
    return JSON.parse(trimmed.slice(start, end + 1));
  }

  async function analyseNote(transcript, sourceLang, listenerLang) {
    const listener = ttsMeta(listenerLang);
    const response = await apiFetch("/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${state.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "You summarise voice notes for a global audience. Reply with JSON only, no markdown. Keys: summary (string), action_items (array of short strings), translated_transcript (string), translated_summary (string), translated_action_items (array of strings). Write summary and action_items in the listener language. Translate the transcript faithfully into the listener language.",
          },
          {
            role: "user",
            content: JSON.stringify({
              source_language: sourceLang || "unknown",
              listener_language: listener.code,
              listener_language_name: listener.name,
              transcript,
            }),
          },
        ],
      }),
    });
    if (!response.ok) throw new Error(await readError(response));
    const data = await response.json();
    const content = data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : "";
    const parsed = extractJson(content);
    return {
      language: listenerLang,
      transcript: parsed.translated_transcript || transcript,
      summary: parsed.translated_summary || parsed.summary || "",
      actionItems: parsed.translated_action_items || parsed.action_items || [],
      originalSummary: parsed.summary || "",
      originalActions: parsed.action_items || [],
    };
  }

  async function synthesizeSpeech(text, language, voiceId) {
    const response = await apiFetch("/tts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${state.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: text.slice(0, 60000),
        voice_id: voiceId,
        language,
      }),
    });
    if (!response.ok) throw new Error(await readError(response));
    const type = response.headers.get("content-type") || "";
    if (type.includes("application/json")) {
      const data = await response.json();
      if (data.audio) {
        const binary = atob(data.audio);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        return new Blob([bytes], { type: data.content_type || "audio/mpeg" });
      }
      throw new Error(data.error || "Text to speech returned no audio.");
    }
    return response.blob();
  }

  async function processAudio(blob, filename) {
    if (!isLive()) {
      toast("Demo mode cannot transcribe new audio. Open a sample, or add an API key.");
      setStatus("Add an API key to transcribe a new recording. Sample notes work without a key.");
      return;
    }
    try {
      setBusy(true, "Transcribing with Grok Speech to Text…");
      const stt = await transcribe(blob, filename);
      const transcript = (stt.text || "").trim();
      if (!transcript) throw new Error("No speech was detected in that audio.");
      setStatus("Summarising and translating with Grok…");
      const analysis = await analyseNote(transcript, stt.language, els.listenerLang.value);
      const note = {
        id: `note-${Date.now()}`,
        title: transcript.slice(0, 42) + (transcript.length > 42 ? "…" : ""),
        demo: false,
        sourceLang: stt.language || "unknown",
        duration: stt.duration || null,
        transcript,
        summary: analysis.summary,
        actionItems: analysis.actionItems,
        liveTranslation: analysis,
        createdAt: Date.now(),
      };
      state.note = note;
      renderNote();
      rememberNote(note);
      setStatus(`Detected language: ${languageName(note.sourceLang)}.`);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusy(false);
    }
  }

  async function refreshTranslation() {
    if (!state.note) return;
    if (state.note.demo || state.note.translations) {
      renderNote();
      return;
    }
    if (!isLive()) {
      renderNote();
      return;
    }
    try {
      setBusy(true, "Translating into the listener language…");
      const analysis = await analyseNote(
        state.note.transcript,
        state.note.sourceLang,
        els.listenerLang.value
      );
      state.note.liveTranslation = analysis;
      state.note.summary = analysis.summary;
      state.note.actionItems = analysis.actionItems;
      renderNote();
      rememberNote(state.note);
    } catch (error) {
      handleApiError(error);
    } finally {
      setBusy(false);
    }
  }

  function preferredMime() {
    const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
    if (!window.MediaRecorder) return "";
    return types.find((type) => MediaRecorder.isTypeSupported(type)) || "";
  }

  async function startRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast("This browser cannot record audio.");
      return;
    }
    try {
      state.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast("Microphone permission is needed to record.");
      return;
    }
    const mime = preferredMime();
    state.chunks = [];
    state.recorder = mime
      ? new MediaRecorder(state.stream, { mimeType: mime })
      : new MediaRecorder(state.stream);
    state.recorder.addEventListener("dataavailable", (event) => {
      if (event.data && event.data.size) state.chunks.push(event.data);
    });
    state.recorder.addEventListener("stop", onRecordStop);
    state.recorder.start();
    state.startedAt = Date.now();
    els.recordBtn.setAttribute("aria-pressed", "true");
    els.recordLabel.textContent = "Stop";
    els.timer.textContent = "00:00";
    state.timerId = setInterval(() => {
      els.timer.textContent = formatTime(Date.now() - state.startedAt);
    }, 250);
    state.stopTimerId = setTimeout(() => stopRecording(), MAX_RECORD_MS);
    setStatus("Recording…");
  }

  function stopRecording() {
    if (state.recorder && state.recorder.state !== "inactive") state.recorder.stop();
    clearInterval(state.timerId);
    clearTimeout(state.stopTimerId);
    els.recordBtn.setAttribute("aria-pressed", "false");
    els.recordLabel.textContent = "Record";
    if (state.stream) {
      state.stream.getTracks().forEach((track) => track.stop());
      state.stream = null;
    }
  }

  function onRecordStop() {
    const type = (state.recorder && state.recorder.mimeType) || "audio/webm";
    const blob = new Blob(state.chunks, { type });
    const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
    processAudio(blob, `note.${ext}`);
  }

  function onFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      toast("Please upload an audio file smaller than 25 MB.");
      return;
    }
    processAudio(file, file.name || "upload.webm");
  }

  function openSettings() {
    els.apiKey.value = state.apiKey;
    els.dialog.showModal();
    els.apiKey.focus();
  }

  function saveKey() {
    const value = els.apiKey.value.trim();
    state.apiKey = value;
    if (value) localStorage.setItem(KEY_STORAGE, value);
    else localStorage.removeItem(KEY_STORAGE);
    updateMode();
    renderNote();
    toast(value ? "API key saved in this browser." : "API key cleared. Demo mode is on.");
  }

  function clearKey() {
    els.apiKey.value = "";
    state.apiKey = "";
    localStorage.removeItem(KEY_STORAGE);
    updateMode();
    renderNote();
    toast("API key cleared. Demo mode is on.");
  }

  els.recordBtn.addEventListener("click", () => {
    if (els.recordBtn.getAttribute("aria-pressed") === "true") stopRecording();
    else startRecording();
  });
  els.fileInput.addEventListener("change", onFile);
  els.playBtn.addEventListener("click", playNote);
  els.stopBtn.addEventListener("click", () => {
    stopPlayback();
    setStatus("Playback stopped.");
  });
  els.downloadBtn.addEventListener("click", downloadAudio);
  els.listenerLang.addEventListener("change", refreshTranslation);
  els.openSettings.addEventListener("click", openSettings);
  els.saveKey.addEventListener("click", (event) => {
    event.preventDefault();
    saveKey();
    els.dialog.close();
  });
  els.clearKey.addEventListener("click", clearKey);
  els.clearHistory.addEventListener("click", () => {
    state.history = [];
    saveHistory();
    renderHistory();
    toast("History cleared.");
  });
  document.getElementById("settings-form").addEventListener("submit", (event) => {
    if (event.submitter && event.submitter.value === "save") {
      event.preventDefault();
      saveKey();
      els.dialog.close();
    }
  });

  if (window.speechSynthesis) {
    speechSynthesis.addEventListener("voiceschanged", () => {});
  }

  fillPickers();
  renderSamples();
  renderHistory();
  updateMode();
  openSample("demo-ja-studio");
})();
