import { SpeechGate, resampleMono, rms } from './audio-utils.js';

export class VoiceMode {
  constructor({ onState, onUtterance, getLanguage, onSpeaking, onPulse }) {
    Object.assign(this, { onState, onUtterance, getLanguage, onSpeaking, onPulse });
    this.active = false;
    this.generation = 0;
    this.phase = 'idle';
  }
  state(phase, detail) {
    this.phase = phase;
    if (!this.modelReady && ['listening', 'hearing'].includes(phase)) {
      detail = { preparing: true, progress: this.modelProgress };
    }
    this.onState(phase, detail);
  }
  async start() {
    if (this.active) return;
    const generation = ++this.generation;
    this.active = true;
    this.modelReady = false;
    this.modelProgress = null;
    this.pending = [];
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) throw new Error('unsupported');
      this.state('permission');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: {
        channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true,
      } });
      if (generation !== this.generation) { stream.getTracks().forEach(track => track.stop()); return; }
      this.stream = stream;
      this.context = new AudioContext();
      await this.context.resume();
      await this.context.audioWorklet.addModule(new URL('./capture-worklet.js', import.meta.url));
      if (generation !== this.generation) return;
      this.gate = new SpeechGate(this.context.sampleRate);
      this.input = this.context.createMediaStreamSource(stream);
      this.highpass = this.context.createBiquadFilter();
      this.highpass.type = 'highpass';
      this.highpass.frequency.value = 75;
      this.capture = new AudioWorkletNode(this.context, 'fluctlight-capture');
      this.mute = this.context.createGain();
      this.mute.gain.value = 0;
      this.input.connect(this.highpass).connect(this.capture).connect(this.mute).connect(this.context.destination);
      this.capture.port.onmessage = ({ data }) => this.frame(data, generation);
      this.worker = new Worker(new URL('./recognition-worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => {
        if (generation !== this.generation) return;
        if (data.type === 'progress') {
          if (!this.modelReady && data.event.status === 'progress' && /(?:encoder|decoder)/.test(data.event.file || '')) {
            this.progress ||= new Map();
            this.progress.set(data.event.file, { loaded: data.event.loaded, total: data.event.total });
            const entries = [...this.progress.values()];
            const total = entries.reduce((n, item) => n + (item.total || 0), 0);
            const loaded = entries.reduce((n, item) => n + (item.loaded || 0), 0);
            this.modelProgress = total ? Math.round(loaded / total * 100) : null;
            if (['listening', 'hearing'].includes(this.phase)) this.state(this.phase);
          }
        } else if (data.type === 'ready') this.onModelReady();
        else if (data.type === 'transcript') this.handleTranscript(data.text, generation);
        else if (data.type === 'error') this.fail('recognition');
      };
      this.worker.onerror = () => { if (generation === this.generation) this.fail('recognition'); };
      // Capture immediately while the worker downloads and initializes the model.
      this.listen(undefined, true);
      this.worker.postMessage({ type: 'load' });
    } catch (error) {
      if (generation !== this.generation) return;
      this.fail(error.name === 'NotAllowedError' || error.name === 'SecurityError' ? 'permissionDenied' : error.message === 'unsupported' ? 'unsupported' : 'microphone');
    }
  }
  listen(detail, immediate = false) {
    this.gate?.reset();
    this.quietSamples = 0;
    this.quietFloor = Infinity;
    this.listenDetail = detail;
    this.state(immediate ? 'listening' : 'arming', detail);
  }
  onModelReady() {
    this.modelReady = true;
    if (this.phase === 'queued' || (this.phase === 'listening' && this.pending.length)) this.processNext();
    else if (['listening', 'hearing'].includes(this.phase)) this.state(this.phase);
  }
  processNext() {
    if (!this.modelReady || !this.pending.length) return false;
    const { audio, language } = this.pending.shift();
    this.state('transcribing');
    this.worker.postMessage({ type: 'transcribe', audio, language }, [audio.buffer]);
    return true;
  }
  resumeListening(detail) {
    if (!this.processNext()) this.listen(detail);
  }
  frame(frame, generation) {
    if (generation !== this.generation) return;
    if (this.phase === 'arming') {
      const level = rms(frame);
      this.quietFloor = Math.min(level, this.quietFloor * 1.002);
      const threshold = Math.max(0.012, Math.min(0.035, this.quietFloor * 1.6));
      this.quietSamples = level < threshold ? this.quietSamples + frame.length : 0;
      if (this.quietSamples >= this.context.sampleRate * 0.22) {
        this.gate.noise = Math.max(0.004, Math.min(0.018, this.quietFloor));
        this.state('listening', this.listenDetail);
      }
      return;
    }
    if (!['listening', 'hearing'].includes(this.phase)) return;
    const event = this.gate.push(frame);
    if (event?.type === 'start') this.state('hearing');
    if (event?.type === 'discard') {
      if (!this.processNext()) this.listen(undefined, !this.modelReady);
    }
    if (event?.type === 'utterance') {
      const audio = resampleMono(event.audio, this.context.sampleRate);
      this.pending.push({ audio, language: this.getLanguage() });
      if (this.processNext()) return;
      // Bound local memory while a slow first download is in progress.
      if (this.pending.length >= 4) this.state('queued');
      else this.listen(undefined, true);
    }
  }
  async handleTranscript(text, generation) {
    if (generation !== this.generation) return;
    if (!text || /^[\s.,!?…]+$/.test(text)) { this.resumeListening(); return; }
    this.state('sending');
    try {
      const reply = await this.onUtterance(text);
      if (generation !== this.generation) return;
      if (reply) {
        const language = this.getLanguage() === 'auto' ? (/[а-яё]/i.test(reply) ? 'ru' : 'en') : this.getLanguage();
        const spoken = await this.speak(reply, language);
        if (generation === this.generation) this.resumeListening(spoken === false ? 'noLocalVoice' : undefined);
        return;
      }
    } catch { /* The chat displays its own request error. */ }
    if (generation === this.generation) this.resumeListening();
  }
  async speak(text, language) {
    const generation = this.generation;
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) return false;
    let voices = synth.getVoices();
    if (!voices.length) {
      await new Promise(resolve => {
        const done = () => { clearTimeout(timer); synth.removeEventListener('voiceschanged', done); resolve(); };
        const timer = setTimeout(done, 1200);
        synth.addEventListener('voiceschanged', done, { once: true });
      });
      voices = synth.getVoices();
    }
    if (!this.active || generation !== this.generation) return false;
    const voice = voices.find(item => item.localService && item.lang.toLowerCase().startsWith(language));
    if (!voice) return false;
    await new Promise(resolve => {
      const plain = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*_#]/g, '').trim();
      const utterance = new SpeechSynthesisUtterance(plain.slice(0, 1800));
      utterance.voice = voice;
      utterance.lang = voice.lang;
      this.finishSpeech = () => { this.finishSpeech = null; this.onSpeaking(false); resolve(); };
      utterance.onstart = () => { if (this.active) { this.state('speaking'); this.onSpeaking(true); } };
      utterance.onboundary = () => this.onPulse();
      utterance.onend = utterance.onerror = () => this.finishSpeech?.();
      synth.speak(utterance);
    });
    return true;
  }
  fail(reason) { this.stop(false); this.state('error', reason); }
  stop(notify = true) {
    ++this.generation;
    this.active = false;
    if (this.finishSpeech) { window.speechSynthesis?.cancel(); this.finishSpeech?.(); }
    this.worker?.terminate(); this.worker = null;
    this.stream?.getTracks().forEach(track => track.stop()); this.stream = null;
    this.capture?.disconnect(); this.input?.disconnect(); this.highpass?.disconnect(); this.mute?.disconnect();
    this.capture = this.input = this.highpass = this.mute = null;
    this.context?.close().catch(() => {}); this.context = null;
    this.gate = null; this.progress = null;
    this.pending = []; this.modelReady = false; this.modelProgress = null;
    this.onSpeaking(false);
    if (notify) this.state('idle');
  }
}
