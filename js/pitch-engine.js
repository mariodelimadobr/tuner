class PitchEngine {
    constructor(sampleRate = 44100) {
        this.sampleRate = sampleRate;
        this.noteStrings = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    }

    /**
     * Detecta a frequência fundamental usando Autocorrelação com Interpolação Parabólica
     */
    detectPitch(buffer) {
        const SIZE = buffer.length;
        let rms = 0;

        for (let i = 0; i < SIZE; i++) {
            const val = buffer[i];
            rms += val * val;
        }
        rms = Math.sqrt(rms / SIZE);

        // Noise gate: ignora ruído ambiente fraco
        if (rms < 0.01) return null;

        // Recorta as bordas silenciosas do buffer para melhorar a precisão
        let r1 = 0, r2 = SIZE - 1;
        const threshold = 0.2;
        for (let i = 0; i < SIZE / 2; i++) {
            if (Math.abs(buffer[i]) < threshold) { r1 = i; break; }
        }
        for (let i = 1; i < SIZE / 2; i++) {
            if (Math.abs(buffer[SIZE - i]) < threshold) { r2 = SIZE - i; break; }
        }

        const trimmedBuffer = buffer.slice(r1, r2);
        const trimmedSize = trimmedBuffer.length;
        const c = new Float32Array(trimmedSize);

        for (let i = 0; i < trimmedSize; i++) {
            for (let j = 0; j < trimmedSize - i; j++) {
                c[i] += trimmedBuffer[j] * trimmedBuffer[j + i];
            }
        }

        let d = 0;
        while (c[d] > c[d + 1]) d++;

        let maxval = -1, maxpos = -1;
        for (let i = d; i < trimmedSize; i++) {
            if (c[i] > maxval) {
                maxval = c[i];
                maxpos = i;
            }
        }

        let T0 = maxpos;
        if (T0 <= 0 || T0 >= trimmedSize - 1) return null;

        // Interpolação parabólica para precisão sub-amostra
        const x1 = c[T0 - 1], x2 = c[T0], x3 = c[T0 + 1];
        const a = (x1 + x3 - 2 * x2) / 2;
        const b = (x3 - x1) / 2;
        if (a) T0 = T0 - b / (2 * a);

        const freq = this.sampleRate / T0;

        // Filtro de faixa útil musical (25 Hz a 2000 Hz)
        if (freq < 25 || freq > 2000) return null;

        return freq;
    }

    /**
     * Converte frequência (Hz) para Nota, Oitava e Cents com base na calibração de A4
     */
    frequencyToNoteData(frequency, a4Freq = 440) {
        const noteNum = 12 * (Math.log(frequency / a4Freq) / Math.log(2));
        const midiNote = Math.round(noteNum) + 69;
        const cents = Math.floor((noteNum - Math.round(noteNum)) * 100);

        const noteName = this.noteStrings[midiNote % 12];
        const octave = Math.floor(midiNote / 12) - 1;
        const targetFreq = a4Freq * Math.pow(2, (midiNote - 69) / 12);

        return {
            note: noteName,
            octave: octave,
            fullName: `${noteName}${octave}`,
            midi: midiNote,
            cents: cents,
            targetFreq: targetFreq
        };
    }

    /**
     * Calcula a diferença em cents entre duas frequências exatas
     */
    getCentsDifference(detectedFreq, targetFreq) {
        return Math.floor(1200 * Math.log2(detectedFreq / targetFreq));
    }
}
