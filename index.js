const express = require('express');
const axios = require('axios');
const cors = require('cors');
const Retell = require('retell-sdk');
const app = express();
const port = 8080;
const RETELL_API_KEY = 'key_f284a710b05c01645b1bcb2f5317';
const client = new Retell({ apiKey: RETELL_API_KEY });

app.use(cors({
    origin: '*',
    methods: ['POST', 'GET'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Retell-Signature'],
}));

app.use(express.json());

class WebhookService {
    constructor(retellApiKey) {
        this.retellClient = new Retell({ apiKey: retellApiKey });
    }

    async processEvent(eventType, callData) {
        try {
            console.log('Processing event:', {
                type: eventType,
                callId: callData?.call_id,
                data: callData
            });
        } catch (error) {
            console.error('Error processing event:', error);
            throw error;
        }
    }
}

app.post('/create-agent', async (req, res) => {
    try {
        const agentResponse = await client.agent.create({
            response_engine: { llm_id: 'llm_234sdertfsdsfsdf', type: 'retell-llm' },
            voice_id: '11labs-Adrian',
        });
        res.status(201).json({ agent_id: agentResponse.agent_id });
    } catch (error) {
        console.error('Error creating agent:', error);
        res.status(500).json({ error: 'Failed to create agent' });
    }
});

app.post('/create-web-call', async (req, res) => {
    const { agent_id, metadata, retell_llm_dynamic_variables } = req.body;
    try {
        const payload = {
            agent_id,
            ...(metadata && { metadata }),
            ...(retell_llm_dynamic_variables && { retell_llm_dynamic_variables })
        };
        
        console.log('Creating web call with payload:', payload);
        const response = await axios.post(
            'https://api.retellai.com/v2/create-web-call',
            payload,
            {
                headers: {
                    'Authorization': `Bearer ${RETELL_API_KEY}`,
                    'Content-Type': 'application/json',
                },
            }
        );
        res.status(201).json(response.data);
    } catch (error) {
        console.error('Error creating web call:', error.response?.data || error.message);
        res.status(500).json({ error: 'Failed to create web call' });
    }
});

app.get('/list-calls', async (req, res) => {
    try {
        const callResponses = await client.call.list();
        const callDetails = callResponses.map(call => ({
            recording_url: call.recording_url,
            transcript: call.transcript,
            call_analysis:call.call_analysis
        }));
        res.status(200).json(callDetails);
    } catch (error) {
        console.error('Error listing calls:', error);
        res.status(500).json({ error: 'Failed to list calls' });
    }
});

app.post('/webhook', async (req, res) => {
    console.log('Received webhook request:', {
        body: req.body
    });

    const webhookService = new WebhookService(RETELL_API_KEY);

    try {
        const args = req.body?.args;
        if (args?.duration) {
            const waitTimeMs = parseInt(args.duration);
            if (!isNaN(waitTimeMs) && waitTimeMs > 0) {
                console.log(`Waiting for ${waitTimeMs}ms`);
                await new Promise(resolve => setTimeout(resolve, waitTimeMs));
                console.log('Wait completed');
            }
        }

        if (req.body?.event && req.body?.data) {
            await webhookService.processEvent(req.body.event, req.body.data);
        }

        res.status(204).end();
    } catch (error) {
        console.error('Webhook error:', {
            error: error.message,
            body: req.body
        });
        res.status(204).end();
    }
});

app.options('/webhook', cors());

app.use((err, req, res, next) => {
    console.error('Global error:', {
        message: err.message,
        path: req.path,
        method: req.method
    });
    res.status(500).json({ 
        message: 'Internal Server Error', 
        error: err.message 
    });
});

app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
});
