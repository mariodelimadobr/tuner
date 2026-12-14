# 🎸 Afinador Pro — Multi-Instrumentos & Cromático (Web Audio API)

> Demo: https://crud-bmvc.com/music/tuner
---

Aplicação web interativa de afinador musical de alta precisão desenvolvida em **HTML5, CSS3 e JavaScript puro (Vanilla JS)**, utilizando a **Web Audio API** sem dependências externas.

Projetado para operar no padrão de afinadores profissionais de bancada/pedal, conta com motor DSP de autocorrelação com interpolação parabólica, calibração dinâmica de frequência de referência ($A_4$) e sintetizador integrado de diapasão.

---

## ✨ Funcionalidades

- **Detecção de Alta Precisão ($\pm 0.1$ cent):** Algoritmo de autocorrelação normalizada com corte de ruído (Noise Gate) e interpolação parabólica sub-amostra.
- **Suporte a Graves Extremos:** Buffer de `4096` amostras otimizado para captar com estabilidade desde o $B_0$ ($30.87\text{ Hz}$) de baixos de 5 e 6 cordas até notas agudas de violino e bandolim.
- **Calibração Dinâmica ($A_4$):** Ajuste fino da frequência padrão entre `430 Hz` e `450 Hz` (padrão `440 Hz`, suporte a `432 Hz`, `442 Hz` orquestral, etc.) com recálculo automático de todas as cordas.
- **Modo Automático e Trava Manual:** Identifica automaticamente a corda tocada ou permite travar uma corda específica (ideal para troca de encordoamento).
- **Diapasão Integrado:** Ao clicar em qualquer corda, emite um tom de referência sintetizado (onda triangular suavizada).
- **Áudio Puro:** Desativa filtros de voz do navegador (`echoCancellation`, `noiseSuppression`, `autoGainControl`) para preservar os harmônicos naturais do instrumento.

---

## 🎼 Instrumentos e Afinações Suportadas

Configurados de forma modular no arquivo `data/instruments.json`:

- **Modo Cromático:** Universal (detecta qualquer nota da escala temperada).
- **Violão / Guitarra (6 cordas):** Padrão E, Meio Tom Abaixo ($E\flat$), Drop D, Open G (`DGDGBD`), Open D (`DADF#AD`) e DADGAD.
- **Violão / Guitarra (7 cordas):** Brasileiro / Choro & Samba (`C2`) e Padrão (`B1`).
- **Viola Caipira (10 cordas / 5 pares):** Cebolão em Ré (`D`), Cebolão em Mi (`E`) e Rio Abaixo (`G`).
- **Contrabaixo:** 4 Cordas Padrão (`EADG`), 4 Cordas Drop D (`DADG`), 5 Cordas (`BEADG`) e 6 Cordas (`BEADGC`).
- **Ukulele:** Soprano/Concert/Tenor (`GCEA`), Low G (`G3 C4 E4 A4`) e Barítono (`DGBE`).
- **Cordas Friccionadas:** Violino, Viola de Arco e Violoncelo.
- **Outros:** Cavaquinho (`DGBD`) e Bandolim (`GDAE`).

---

## 📁 Estrutura de Diretórios

```text
/tuner/
├── index.html            # Estrutura semântica da interface e visor SVG
├── README.md             # Documentação do projeto
├── data/
│   └── instruments.json  # Banco de dados de instrumentos e frequências
├── css/
│   └── tuner.css         # Estilização responsiva e animações do visor
└── js/
    ├── pitch-engine.js   # Motor matemático DSP (Autocorrelação + Interpolação)
    └── tuner-app.js      # Controlador de UI, Web Audio API e gerador de tom
```

---

## 🚀 Como Executar

Como a aplicação utiliza `fetch()` para carregar `data/instruments.json` e requer acesso ao microfone via `navigator.mediaDevices.getUserMedia()`, ela **deve ser servida através de um servidor web** (não funciona abrindo diretamente via `file://`).

### Requisitos
1. **Servidor Local ou Remoto:** Apache, Nginx, PHP Built-in Server, Live Server (VS Code) ou Python HTTP Server.
2. **HTTPS ou Localhost:** Navegadores modernos exigem conexão segura (`https://`) ou ambiente local (`localhost` / `127.0.0.1`) para liberar a permissão do microfone.

### Exemplo rápido com servidor local:
```bash
# Usando PHP
php -S localhost:8000

# Ou usando Python 3
python3 -m http.server 8000
```
Acesse `http://localhost:8000` no navegador e clique em **"Ativar Microfone"**.

---

## 🛠️ Como Adicionar Novos Instrumentos

Para incluir um novo instrumento ou afinação personalizada, basta adicionar uma nova chave no arquivo `data/instruments.json` seguindo o padrão:

```json
"meu_instrumento": {
  "name": "Nome Exibido no Seletor",
  "autoDetect": true,
  "strings": [
    { "string": 4, "note": "G3", "freq": 196.00 },
    { "string": 3, "note": "D4", "freq": 293.66 },
    { "string": 2, "note": "A4", "freq": 440.00 },
    { "string": 1, "note": "E5", "freq": 659.25 }
  ]
}
```
> **Nota:** As frequências (`freq`) no JSON devem sempre ser cadastradas tomando como base a afinação padrão **$A_4 = 440\text{ Hz}$**. Caso o usuário altere a calibração na interface, o sistema ajusta os valores matematicamente em tempo real.
