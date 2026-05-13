const http = require('http');

const data = JSON.stringify({
    room_id: 1,
    customer_name: 'Test',
    customer_phone: '+91 1234567890',
    check_in_date: '2026-05-14',
    check_out_date: '2026-05-15',
    total_price: 1000
});

const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/bookings',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
    }
};

const req = http.request(options, (res) => {
    let responseData = '';
    res.on('data', (chunk) => {
        responseData += chunk;
    });
    res.on('end', () => {
        console.log(`STATUS: ${res.statusCode}`);
        console.log(`BODY: ${responseData}`);
    });
});

req.on('error', (error) => {
    console.error(error);
});

req.write(data);
req.end();
