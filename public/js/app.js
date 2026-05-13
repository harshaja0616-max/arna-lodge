// API Endpoints Base URL
const API_URL = '/api';

// Navbar Scroll Effect
window.addEventListener('scroll', () => {
    const nav = document.querySelector('.navbar');
    if (nav && !nav.classList.contains('solid-nav')) {
        if (window.scrollY > 50) {
            nav.classList.add('scrolled');
        } else {
            nav.classList.remove('scrolled');
        }
    }
});

// Fetch Rooms on Load
async function fetchRooms() {
    const listContainer = document.getElementById('rooms-list');
    if (!listContainer) return;

    try {
        const response = await fetch(`${API_URL}/rooms`);
        const result = await response.json();
        
        listContainer.innerHTML = '';
        
        if (result.data.length === 0) {
            listContainer.innerHTML = '<p style="text-align:center;width:100%;font-size:1.2rem;color:#777">No rooms found. Please run the init-db script.</p>';
            return;
        }

        result.data.forEach(room => {
            const isAvail = room.available_quantity > 0;
            const badgeClass = isAvail ? '' : 'booked';
            const badgeText = isAvail ? `${room.available_quantity} Available` : 'Sold Out';
            const btnHtml = isAvail 
                ? `<button class="btn btn-primary" onclick="openBookingModal(${room.id}, '${room.name}', ${room.price_per_night}, ${room.available_quantity})">Book Now</button>` 
                : `<button class="btn" style="background:#ddd; cursor:not-allowed;" disabled>Sold Out</button>`;

            const roomHtml = `
                <div class="room-card">
                    <div class="room-img">
                        <img src="${room.image_url}" alt="${room.name}">
                        <div class="room-badge ${badgeClass}">${badgeText}</div>
                    </div>
                    <div class="room-details">
                        <h3>${room.name}</h3>
                        <p class="room-price">₹${room.price_per_night.toFixed(2)} <span>/ night</span></p>
                        <p class="room-desc">${room.description}</p>
                        <div class="room-footer" style="margin-top:auto; padding-top:1rem;">
                            ${btnHtml}
                        </div>
                    </div>
                </div>
            `;
            listContainer.innerHTML += roomHtml;
        });
    } catch (error) {
        console.error("Error fetching rooms", error);
        listContainer.innerHTML = '<p style="text-align:center;width:100%;color:red">Failed to load rooms. Is the server running?</p>';
    }
}

// Modal Logic
const modal = document.getElementById('booking-modal');
const closeBtn = document.getElementById('close-modal');

if (closeBtn) {
    closeBtn.onclick = function() {
        modal.classList.remove('active');
    }
}

window.onclick = function(event) {
    if (event.target == modal) {
        modal.classList.remove('active');
    }
}

function openBookingModal(roomId, roomName, price, maxAvail) {
    // Reset Form first
    document.getElementById('booking-form').reset();
    
    // Set Values
    document.getElementById('room_id').value = roomId;
    document.getElementById('price_per_night').value = price;
    document.getElementById('modal-room-name').innerText = roomName;
    document.getElementById('modal-room-price').innerText = `₹${price.toFixed(2)}`;
    
    const qtyInput = document.getElementById('room_quantity');
    if (qtyInput) {
        qtyInput.max = maxAvail;
        qtyInput.value = 1;
        document.getElementById('available_quantity_text').innerText = `Max ${maxAvail} room(s)`;
    }
    
    updatePriceCalc();
    
    // Set min date for date pickers to today
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('check_in_date').min = today;
    document.getElementById('check_out_date').min = today;

    document.getElementById('booking-message').innerHTML = '';
    modal.classList.add('active');
}

// Price Calculator
const checkInInput = document.getElementById('check_in_date');
const checkOutInput = document.getElementById('check_out_date');

function updatePriceCalc() {
    const rate = parseFloat(document.getElementById('price_per_night').value || 0);
    let nights = 0;
    let total = 0;

    if (checkInInput && checkOutInput && checkInInput.value && checkOutInput.value) {
        const inDate = new Date(checkInInput.value);
        const outDate = new Date(checkOutInput.value);
        const diffTime = Math.abs(outDate - inDate);
        nights = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
        if(nights < 1) nights = 1;
    }

    const qtyInput = document.getElementById('room_quantity');
    const quantity = qtyInput ? parseInt(qtyInput.value || 1) : 1;

    total = nights * rate * quantity;

    // Display
    const rateEl = document.getElementById('display-rate');
    const nightsEl = document.getElementById('display-nights');
    const totalEl = document.getElementById('display-total');
    
    if(rateEl) rateEl.innerText = `₹${rate.toFixed(2)}`;
    if(nightsEl) nightsEl.innerText = nights;
    if(totalEl) totalEl.innerText = `₹${total.toFixed(2)}`;

    return total;
}

if(checkInInput && checkOutInput) {
    checkInInput.addEventListener('change', () => {
        // ensure checkout is after checkin
        if(checkOutInput.value && new Date(checkOutInput.value) <= new Date(checkInInput.value)) {
            const nextDay = new Date(checkInInput.value);
            nextDay.setDate(nextDay.getDate() + 1);
            checkOutInput.value = nextDay.toISOString().split('T')[0];
        }
        checkOutInput.min = checkInInput.value;
        updatePriceCalc();
    });
    checkOutInput.addEventListener('change', updatePriceCalc);
    
    const qtyInput = document.getElementById('room_quantity');
    if(qtyInput) {
        qtyInput.addEventListener('change', updatePriceCalc);
        qtyInput.addEventListener('input', updatePriceCalc);
    }
}

// Submit Booking
const bookingForm = document.getElementById('booking-form');
if (bookingForm) {
    bookingForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const total = updatePriceCalc();
        if(total <= 0) {
            document.getElementById('booking-message').innerHTML = '<span style="color:var(--error)">Invalid dates</span>';
            return;
        }

        const btn = document.getElementById('submit-booking-btn');
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';
        btn.disabled = true;

        const countryCode = document.getElementById('country_code').value;
        const phone = document.getElementById('customer_phone').value;
        const qtyInput = document.getElementById('room_quantity');
        const quantity = qtyInput ? parseInt(qtyInput.value) : 1;

        const data = {
            room_id: document.getElementById('room_id').value,
            customer_name: document.getElementById('customer_name').value,
            customer_phone: countryCode + " " + phone,
            quantity: quantity,
            check_in_date: document.getElementById('check_in_date').value,
            check_out_date: document.getElementById('check_out_date').value,
            total_price: total
        };

        try {
            const response = await authFetch(`${API_URL}/bookings`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            
            const result = await response.json();
            
            if (response.ok) {
                document.getElementById('booking-message').innerHTML = '<span style="color:var(--success)">Booking Successful!</span>';
                setTimeout(() => {
                    modal.classList.remove('active');
                    fetchRooms(); // refresh rooms to update availability
                }, 2000);
            } else {
                document.getElementById('booking-message').innerHTML = `<span style="color:var(--error)">${result.error || 'Failed to book'}</span>`;
            }
        } catch (error) {
            document.getElementById('booking-message').innerHTML = '<span style="color:var(--error)">Network error. Is server running?</span>';
        } finally {
            btn.innerHTML = 'Confirm Booking';
            btn.disabled = false;
        }
    });
}

// Admin Dashboard Logic
async function fetchAdminBookings() {
    const tableBody = document.getElementById('bookings-table-body');
    if (!tableBody) return;

    try {
        const response = await fetch(`${API_URL}/bookings?admin_pwd=admin123`);
        const result = await response.json();
        
        tableBody.innerHTML = '';
        
        if (result.data.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="8" class="text-center">No bookings found yet.</td></tr>';
            return;
        }

        result.data.forEach(booking => {
            const dateStr = new Date(booking.booking_date).toLocaleString();
            const tr = `
                <tr>
                    <td><strong>#${booking.id.toString().padStart(4, '0')}</strong></td>
                    <td>${booking.customer_name}</td>
                    <td>${booking.customer_phone}</td>
                    <td>${booking.room_name} <em>(${booking.room_number})</em></td>
                    <td>${booking.check_in_date}</td>
                    <td>${booking.check_out_date}</td>
                    <td style="color:var(--primary-dark);font-weight:600;">₹${booking.total_price.toFixed(2)}</td>
                    <td style="color:var(--text-light);font-size:0.85rem">${dateStr}</td>
                    <td>
                        <button class="btn btn-danger" onclick="cancelBooking(${booking.id}, true)" style="padding: 5px 10px; font-size: 0.8rem;">Cancel</button>
                    </td>
                </tr>
            `;
            tableBody.innerHTML += tr;
        });
    } catch (error) {
        console.error("Error fetching bookings", error);
        tableBody.innerHTML = '<tr><td colspan="8" class="text-center" style="color:red">Failed to load bookings. Ensure server is running.</td></tr>';
    }
}

// Admin Reset DB Logic
const resetBtn = document.getElementById('reset-db-btn');
if (resetBtn) {
    resetBtn.addEventListener('click', async () => {
        if(confirm('Are you absolutely sure? This will delete all bookings and make all rooms available.')) {
            try {
                const response = await fetch(`${API_URL}/rooms/reset?admin_pwd=admin123`, { method: 'POST' });
                if (response.ok) {
                    alert('Database successfully reset!');
                    fetchAdminBookings();
                } else {
                    alert('Failed to reset database.');
                }
            } catch (error) {
                alert('Network error. Is the server running?');
            }
        }
    });
}

// --- LIGHTBOX LOGIC ---
document.addEventListener('DOMContentLoaded', () => {
    const lightbox = document.getElementById('lightbox');
    if (!lightbox) return;
    
    const lightboxImg = document.getElementById('lightbox-img');
    const closeBtn = document.querySelector('.lightbox-close');
    const galleryImages = document.querySelectorAll('.gallery-img');

    galleryImages.forEach(img => {
        img.addEventListener('click', () => {
            lightbox.style.display = 'flex';
            lightboxImg.src = img.src;
        });
    });

    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            lightbox.style.display = 'none';
        });
    }

    lightbox.addEventListener('click', (e) => {
        if (e.target !== lightboxImg) {
            lightbox.style.display = 'none';
        }
    });
});

// --- AUTHENTICATION & PROFILE LOGIC ---

// Helper for requests
async function authFetch(url, options = {}) {
    const token = localStorage.getItem('token');
    if (token) {
        options.headers = {
            ...options.headers,
            'Authorization': `Bearer ${token}`
        };
    }
    return fetch(url, options);
}

// Update UI based on auth state
document.addEventListener('DOMContentLoaded', () => {
    const authLink = document.getElementById('nav-auth-link');
    if (authLink) {
        if (localStorage.getItem('token')) {
            authLink.innerHTML = '<a href="/profile.html">Booking History</a>';
        } else {
            authLink.innerHTML = '<a href="/login.html">Login / Signup</a>';
        }
    }
});

// Cancel Booking
async function cancelBooking(id, isAdmin = false) {
    if (!confirm('Are you sure you want to cancel this booking?')) return;
    try {
        let url = `${API_URL}/bookings/${id}`;
        if (isAdmin) url += '?admin_pwd=admin123';
        
        const response = await authFetch(url, { method: 'DELETE' });
        if (response.ok) {
            alert('Booking cancelled successfully.');
            if (isAdmin) fetchAdminBookings();
            else fetchUserProfile();
        } else {
            const res = await response.json();
            alert(res.error || 'Failed to cancel booking');
        }
    } catch (e) {
        alert('Network error.');
    }
}

// Fetch Profile
async function fetchUserProfile() {
    try {
        const response = await authFetch(`${API_URL}/profile`);
        if (!response.ok) {
            localStorage.removeItem('token');
            window.location.href = '/login.html';
            return;
        }
        const data = await response.json();
        
        document.getElementById('profile-name').innerText = data.user.name;
        document.getElementById('profile-phone').innerText = data.user.phone;
        
        const list = document.getElementById('user-bookings-list');
        list.innerHTML = '';
        
        if (!data.bookings || data.bookings.length === 0) {
            list.innerHTML = '<p>No bookings found.</p>';
            return;
        }
        
        data.bookings.forEach(b => {
            list.innerHTML += `
                <div class="booking-card" style="border: 1px solid #ddd; padding: 1rem; border-radius: 8px; margin-bottom: 1rem;">
                    <h4>Room: ${b.room_name} (x${b.quantity || 1})</h4>
                    <p><strong>Dates:</strong> ${b.check_in_date} to ${b.check_out_date}</p>
                    <p><strong>Total:</strong> ₹${b.total_price.toFixed(2)}</p>
                    <button class="btn btn-danger" onclick="cancelBooking(${b.id})" style="margin-top: 10px;">Cancel Booking</button>
                </div>
            `;
        });
    } catch (e) {
        console.error("Error fetching profile", e);
    }
}

// Logout
const logoutBtn = document.getElementById('logout-btn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('token');
        window.location.href = '/';
    });
}

// Auth Forms Logic (Login, Signup, Forgot Password)
const loginForm = document.getElementById('login-form');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const phone = document.getElementById('login-phone').value;
        const password = document.getElementById('login-password').value;
        try {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, password })
            });
            const data = await res.json();
            if (res.ok) {
                localStorage.setItem('token', data.token);
                window.location.href = '/profile.html';
            } else {
                document.getElementById('login-message').innerText = data.error;
            }
        } catch (err) {
            document.getElementById('login-message').innerText = 'Network error.';
        }
    });
}

const signupForm = document.getElementById('signup-form');
if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('signup-name').value;
        const phone = document.getElementById('signup-phone').value;
        const password = document.getElementById('signup-password').value;
        try {
            const res = await fetch(`${API_URL}/auth/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, phone, password })
            });
            const data = await res.json();
            if (res.ok) {
                alert('Account created! Please login.');
                toggleAuthView('login');
            } else {
                document.getElementById('signup-message').innerText = data.error;
            }
        } catch (err) {
            document.getElementById('signup-message').innerText = 'Network error.';
        }
    });
}

const forgotForm = document.getElementById('forgot-form');
if (forgotForm) {
    forgotForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const phone = document.getElementById('forgot-phone').value;
        try {
            const res = await fetch(`${API_URL}/auth/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone })
            });
            const data = await res.json();
            if (res.ok) {
                alert(data.message);
                document.getElementById('reset-phone').value = phone;
                toggleAuthView('reset');
            } else {
                document.getElementById('forgot-message').innerText = data.error;
            }
        } catch (err) {
            document.getElementById('forgot-message').innerText = 'Network error.';
        }
    });
}

const resetForm = document.getElementById('reset-form');
if (resetForm) {
    resetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const phone = document.getElementById('reset-phone').value;
        const otp = document.getElementById('reset-otp').value;
        const newPassword = document.getElementById('reset-password').value;
        try {
            const res = await fetch(`${API_URL}/auth/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, otp, newPassword })
            });
            const data = await res.json();
            if (res.ok) {
                alert(data.message);
                toggleAuthView('login');
            } else {
                document.getElementById('reset-message').innerText = data.error;
            }
        } catch (err) {
            document.getElementById('reset-message').innerText = 'Network error.';
        }
    });
}
