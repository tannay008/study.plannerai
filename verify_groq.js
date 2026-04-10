// Use native fetch (Node.js 18+)

async function testGroqConnection() {
  console.log('Testing GroqCloud connection through local backend...');
  try {
    const response = await fetch('http://localhost:5000/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Hello, respond with ONLY the word "READY" if you are working.' }]
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const reader = response.body;
    let fullOutput = '';
    
    reader.on('data', (chunk) => {
      const line = chunk.toString().trim();
      try {
        const parsed = JSON.parse(line);
        if (parsed.message?.content) {
          fullOutput += parsed.message.content;
          process.stdout.write(parsed.message.content);
        }
      } catch (e) {
        // Ignored for streaming chunks
      }
    });

    reader.on('end', () => {
      console.log('\n\nTest Finished.');
      if (fullOutput.includes('READY')) {
        console.log('✅ SUCCESS: GroqCloud is connected and streaming correctly.');
      } else {
        console.log('⚠️ WARNING: Response received but content mismatch:', fullOutput);
      }
    });

  } catch (err) {
    console.error('❌ FAILED: Could not connect to backend or GroqCloud.', err.message);
    process.exit(1);
  }
}

testGroqConnection();
