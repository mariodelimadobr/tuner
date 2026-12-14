document.addEventListener("DOMContentLoaded", async () => {
    const instrumentSelect = document.getElementById("instrument-select");
    const a4Input = document.getElementById("a4-calibration");
    const btnPower = document.getElementById("btn-power");
    const stringsGrid = document.getElementById("strings-grid");
    const manualLockCheckbox = document.getElementById("manual-lock");

    // Elementos do visor
    const meterPanel = document.querySelector(".meter-panel");
    const gaugeNeedle = document.getElementById("gauge-needle");
    const noteNameEl = document.getElementById("note-name");
    const noteOctaveEl = document.getElementById("note-octave");
    const detectedFreqEl = document.getElementById("detected-freq");
    const targetFreqWrapper = document.getElementById("target-freq-wrapper");
    const targetFreqEl = document.getElementById("target-freq");
    const centsDisplayEl = document.getElementById("cents-display");
    const directionBadgeEl = document.getElementById("tuning-direction");

    let instrumentsData = {};
    let currentInstrumentKey = "guitar_standard";
    let lockedString = null;

    // Variáveis de Áudio
    let audioCtx = null;
    let analyser = null;
    let mediaStream = null;
    let pitchEngine = null;
    let isRunning = false;
    let animationFrameId = null;
    let smoothedCents = 0;

    // Carregar JSON de instrumentos
    try {
        const response = await fetch("data/instruments.json");
        instrumentsData = await response.json();
        populateInstrumentSelect();
        renderStrings();
    } catch (err) {
        console.error("Erro ao carregar instruments.json:", err);
    }

    function populateInstrumentSelect() {
        instrumentSelect.innerHTML = "";
        for (const [key, data] of Object.entries(instrumentsData)) {
            const option = document.createElement("option");
            option.value = key;
            option.textContent = data.name;
            if (key === currentInstrumentKey) option.selected = true;
            instrumentSelect.appendChild(option);
        }
    }

    function getAdjustedFreq(baseFreq440) {
        const a4 = parseFloat(a4Input.value) || 440;
        return baseFreq440 * (a4 / 440);
    }

    function renderStrings() {
        stringsGrid.innerHTML = "";
        lockedString = null;
        const instrument = instrumentsData[currentInstrumentKey];

        if (!instrument || instrument.strings.length === 0) {
            stringsGrid.innerHTML = "<p class='hint-text'>Modo cromático livre: detecta qualquer nota.</p>";
            return;
        }

        instrument.strings.forEach((strObj) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "string-btn";
            btn.dataset.note = strObj.note;
            btn.dataset.baseFreq = strObj.freq;

            const adjustedFreq = getAdjustedFreq(strObj.freq).toFixed(1);
            btn.innerHTML = `
                <span class="str-num">Corda ${strObj.string}</span>
                <span class="str-note">${strObj.note}</span>
                <span class="str-num">${adjustedFreq} Hz</span>
            `;

            btn.addEventListener("click", () => {
                document.querySelectorAll(".string-btn").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                lockedString = strObj;
                playReferenceTone(getAdjustedFreq(strObj.freq));
            });

            stringsGrid.appendChild(btn);
        });
    }

    // Sintetizador de diapasão (onda triangular suavizada)
    function playReferenceTone(freq) {
        const ctx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 1.25);
    }

    async function toggleTuner() {
        if (isRunning) {
            stopTuner();
        } else {
            await startTuner();
        }
    }

    async function startTuner() {
        try {
            // Desativa filtros de voz do navegador para preservar harmônicos reais
            mediaStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    autoGainControl: false,
                    noiseSuppression: false
                }
            });

            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const source = audioCtx.createMediaStreamSource(mediaStream);

            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 4096; // Essencial para graves de baixo (30Hz+)
            source.connect(analyser);

            pitchEngine = new PitchEngine(audioCtx.sampleRate);
            isRunning = true;

            btnPower.textContent = "Desativar Microfone";
            btnPower.classList.add("active");
            directionBadgeEl.textContent = "Ouvindo...";

            updatePitchLoop();
        } catch (err) {
            alert("Não foi possível acessar o microfone. Verifique as permissões do navegador.");
            console.error(err);
        }
    }

    function stopTuner() {
        isRunning = false;
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        if (mediaStream) mediaStream.getTracks().forEach(track => track.stop());
        if (audioCtx && audioCtx.state !== "closed") audioCtx.close();

        btnPower.textContent = "Ativar Microfone";
        btnPower.classList.remove("active");
        directionBadgeEl.textContent = "Microfone desligado";
        directionBadgeEl.className = "badge";
        meterPanel.classList.remove("is-in-tune");
        gaugeNeedle.setAttribute("transform", "rotate(0 150 150)");
    }

    function updatePitchLoop() {
        if (!isRunning) return;

        const buffer = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(buffer);

        const detectedFreq = pitchEngine.detectPitch(buffer);
        const a4 = parseFloat(a4Input.value) || 440;

        if (detectedFreq) {
            const instrument = instrumentsData[currentInstrumentKey];
            let displayNote = "";
            let displayOctave = "";
            let cents = 0;
            let targetFreq = 0;

            // Modo 1: Corda travada manualmente
            if (manualLockCheckbox.checked && lockedString) {
                targetFreq = getAdjustedFreq(lockedString.freq);
                cents = pitchEngine.getCentsDifference(detectedFreq, targetFreq);
                displayNote = lockedString.note.replace(/[0-9]/g, "");
                displayOctave = lockedString.note.replace(/[^0-9]/g, "");
                targetFreqWrapper.hidden = false;
                targetFreqEl.textContent = targetFreq.toFixed(2);
            }
            // Modo 2: Instrumento selecionado com detecção automática da corda mais próxima
            else if (instrument.strings.length > 0) {
                let closestStr = instrument.strings[0];
                let minDiff = Infinity;

                instrument.strings.forEach(s => {
                    const adj = getAdjustedFreq(s.freq);
                    const diff = Math.abs(pitchEngine.getCentsDifference(detectedFreq, adj));
                    if (diff < minDiff) {
                        minDiff = diff;
                        closestStr = s;
                    }
                });

                targetFreq = getAdjustedFreq(closestStr.freq);
                cents = pitchEngine.getCentsDifference(detectedFreq, targetFreq);
                displayNote = closestStr.note.replace(/[0-9]/g, "");
                displayOctave = closestStr.note.replace(/[^0-9]/g, "");
                targetFreqWrapper.hidden = false;
                targetFreqEl.textContent = targetFreq.toFixed(2);

                highlightStringButton(closestStr.note, Math.abs(cents) <= 3);
            }
            // Modo 3: Cromático universal
            else {
                const noteData = pitchEngine.frequencyToNoteData(detectedFreq, a4);
                displayNote = noteData.note;
                displayOctave = noteData.octave;
                cents = noteData.cents;
                targetFreqWrapper.hidden = false;
                targetFreqEl.textContent = noteData.targetFreq.toFixed(2);
            }

            updateUI(detectedFreq, displayNote, displayOctave, cents);
        }

        animationFrameId = requestAnimationFrame(updatePitchLoop);
    }

    function highlightStringButton(noteFullName, isInTune) {
        document.querySelectorAll(".string-btn").forEach(btn => {
            btn.classList.remove("active", "tuned");
            if (btn.dataset.note === noteFullName) {
                btn.classList.add(isInTune ? "tuned" : "active");
            }
        });
    }

    function updateUI(freq, note, octave, rawCents) {
        // Limita o alcance visual da agulha entre -50 e +50 cents
        const clampedCents = Math.max(-50, Math.min(50, rawCents));
        // Filtro passa-baixa para evitar vibração excessiva da agulha
        smoothedCents = smoothedCents * 0.7 + clampedCents * 0.3;

        // Mapeia -50..+50 cents para -65..+65 graus no SVG
        const angle = (smoothedCents / 50) * 65;
        gaugeNeedle.setAttribute("transform", `rotate(${angle.toFixed(1)} 150 150)`);

        noteNameEl.textContent = note;
        noteOctaveEl.textContent = octave;
        detectedFreqEl.textContent = freq.toFixed(2);
        centsDisplayEl.textContent = `${rawCents > 0 ? "+" : ""}${rawCents} cents`;

        if (Math.abs(rawCents) <= 3) {
            meterPanel.classList.add("is-in-tune");
            directionBadgeEl.textContent = "AFINADO";
            directionBadgeEl.className = "badge ok";
        } else if (rawCents < -3) {
            meterPanel.classList.remove("is-in-tune");
            directionBadgeEl.textContent = "BAIXO (Apertar ▲)";
            directionBadgeEl.className = "badge low";
        } else {
            meterPanel.classList.remove("is-in-tune");
            directionBadgeEl.textContent = "ALTO (Afrouxar ▼)";
            directionBadgeEl.className = "badge high";
        }
    }

    // Eventos
    instrumentSelect.addEventListener("change", (e) => {
        currentInstrumentKey = e.target.value;
        renderStrings();
    });

    a4Input.addEventListener("change", () => {
        renderStrings();
    });

    btnPower.addEventListener("click", toggleTuner);
});
