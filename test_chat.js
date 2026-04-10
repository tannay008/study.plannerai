// Using global fetch

async function test() {
  try {
    const response = await fetch('http://localhost:5000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Generate 1 unique MCQ. Output ONLY a JSON array with 1 object: [{"id":1, "question":"Test?", "options":{"A":"Yes","B":"No"}, "correctOption":"A", "solution":"Test"}]' }]
      })
    });

    console.log('Status:', response.status);
    for await (const chunk of response.body) {
      console.log('Chunk:', Buffer.from(chunk).toString());
    }
    console.log('Done.');
  } catch (err) {
    console.error('Error:', err);
  }
}

test();
