const http = require('http');
const cfg = require('../../config');

const PROMPT_TEMPLATE = `Sei un assistente industriale esperto. Analizza questa trascrizione di un supervisore che spiega una procedura di lavoro su una macchina industriale.
Dividi la procedura in step chiari e numerati.
Per ogni step identifica: titolo breve (max 8 parole), istruzione dettagliata, eventuale warning di sicurezza (solo se presente nella trascrizione), timestamp approssimativo di inizio e fine in secondi.

Rispondi SOLO con un array JSON valido, senza testo prima o dopo, con questo formato esatto:
[{"title":"...","instruction":"...","warning":"...","timestamp_start":0,"timestamp_end":10}]

Se non ci sono warning lascia warning come stringa vuota "".
Trascrizione:
TRANSCRIPT_PLACEHOLDER`;

function callOllama(transcript) {
  return new Promise((resolve, reject) => {
    const prompt = PROMPT_TEMPLATE.replace('TRANSCRIPT_PLACEHOLDER', transcript);
    const body = JSON.stringify({
      model:  cfg.OLLAMA_MODEL,
      prompt,
      stream: false,
    });

    const url = new URL(cfg.OLLAMA_URL + '/api/generate');
    const options = {
      hostname: url.hostname,
      port:     url.port || 11434,
      path:     url.pathname,
      method:   'POST',
      headers:  { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          const responseText = parsed.response || '';
          // Extract JSON array from response
          const match = responseText.match(/\[[\s\S]*\]/);
          if (!match) throw new Error('No JSON array found in Ollama response');
          const steps = JSON.parse(match[0]);
          resolve(steps);
        } catch (e) {
          reject(new Error(`Ollama parse error: ${e.message}\nRaw: ${data.slice(0, 500)}`));
        }
      });
    });

    req.on('error', (e) => reject(new Error(`Ollama connection error: ${e.message}. Make sure Ollama is running.`)));
    req.setTimeout(120_000, () => { req.destroy(); reject(new Error('Ollama timeout after 120s')); });
    req.write(body);
    req.end();
  });
}

module.exports = { callOllama };
