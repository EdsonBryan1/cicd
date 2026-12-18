import './bootstrap';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(supabaseUrl, supabaseKey);

// =====================================
// 1. MENGAMBIL ELEMEN HTML
// =====================================

const emailInput = document.getElementById('auth-email');
const passwordInput = document.getElementById('auth-password');

const registerBtn = document.getElementById('register-btn');
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');

const authForms = document.getElementById('auth-forms');
const authUser = document.getElementById('auth-user');

const authMessage = document.getElementById('auth-message');
const userEmail = document.getElementById('user-email');

const registrationForm = document.getElementById('registration-form');
const registrationMessage = document.getElementById('registration-message');

// =====================================
// 2. MEMBUAT PANEL REALTIME
// =====================================

const realtimePanel = document.createElement('div');

realtimePanel.className =
    'mt-6 p-5 rounded-xl border border-slate-700 bg-[#0f172a]';

realtimePanel.innerHTML = `
    <h3 class="text-lg font-bold text-white mb-2">
        Supabase Realtime Database
    </h3>

    <p id="realtime-status" class="text-sm text-slate-400 mb-4">
        Menunggu Authentication...
    </p>

    <div id="realtime-list" class="space-y-3 text-sm"></div>
`;

if (registrationForm) {
    registrationForm.insertAdjacentElement('afterend', realtimePanel);
}

const realtimeStatus = document.getElementById('realtime-status');
const realtimeList = document.getElementById('realtime-list');

// =====================================
// 3. FUNGSI PESAN
// =====================================

function showMessage(element, message, isError = false) {
    if (!element) return;

    element.textContent = message;
    element.classList.remove('hidden');

    element.classList.toggle('text-red-400', isError);
    element.classList.toggle('text-green-400', !isError);
}

// =====================================
// 4. UPDATE TAMPILAN AUTHENTICATION
// =====================================

function updateAuthUI(user) {
    if (user) {
        authForms.classList.add('hidden');
        authUser.classList.remove('hidden');

        userEmail.textContent = user.email;
    } else {
        authForms.classList.remove('hidden');
        authUser.classList.add('hidden');

        userEmail.textContent = '';
    }
}

// =====================================
// 5. REGISTER
// =====================================

registerBtn.addEventListener('click', async () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
        showMessage(authMessage, 'Email dan password wajib diisi.', true);
        return;
    }

    registerBtn.disabled = true;

    try {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
        });

        if (error) throw error;

        if (data.session) {
            updateAuthUI(data.user);
            showMessage(authMessage, 'Registrasi berhasil! Kamu sudah login.');
        } else {
            showMessage(
                authMessage,
                'Registrasi berhasil! Silakan cek email untuk konfirmasi.'
            );
        }
    } catch (error) {
        showMessage(authMessage, error.message, true);
    } finally {
        registerBtn.disabled = false;
    }
});

// =====================================
// 6. LOGIN
// =====================================

loginBtn.addEventListener('click', async () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
        showMessage(authMessage, 'Email dan password wajib diisi.', true);
        return;
    }

    loginBtn.disabled = true;

    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (error) throw error;

        updateAuthUI(data.user);
        showMessage(authMessage, 'Login berhasil!');
    } catch (error) {
        showMessage(authMessage, error.message, true);
    } finally {
        loginBtn.disabled = false;
    }
});

// =====================================
// 7. LOGOUT
// =====================================

logoutBtn.addEventListener('click', async () => {
    try {
        const { error } = await supabase.auth.signOut();

        if (error) throw error;

        updateAuthUI(null);
        showMessage(authMessage, 'Kamu berhasil logout.');
    } catch (error) {
        showMessage(authMessage, error.message, true);
    }
});

// =====================================
// 8. MENAMPILKAN DATA REALTIME
// =====================================

function displayRegistration(item, isNew = false) {
    const existing = document.getElementById(`registration-${item.id}`);

    if (existing) return;

    const entry = document.createElement('div');

    entry.id = `registration-${item.id}`;
    entry.className =
        'p-3 rounded-lg border border-slate-700 bg-slate-800';

    const name = document.createElement('p');
    name.className = 'font-semibold text-white';
    name.textContent = item.nama;

    const packageInfo = document.createElement('p');
    packageInfo.className = 'text-slate-400';
    packageInfo.textContent = `Paket: ${item.paket}`;

    const date = document.createElement('p');
    date.className = 'text-slate-500 text-xs mt-1';
    date.textContent = isNew
        ? 'Pendaftaran baru terdeteksi secara realtime!'
        : `Terdaftar: ${new Date(item.created_at).toLocaleString('id-ID')}`;

    entry.append(name, packageInfo, date);

    realtimeList.prepend(entry);
}

// =====================================
// 9. MENGAMBIL DATA PENDAFTARAN
// =====================================

async function loadRegistrations(user) {
    const { data, error } = await supabase
        .from('workshop_registrations')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

    if (error) throw error;

    realtimeList.replaceChildren();

    if (data.length === 0) {
        realtimeStatus.textContent =
            'Belum ada pendaftaran. Silakan isi formulir workshop.';
        return;
    }

    data.forEach((item) => displayRegistration(item));

    realtimeStatus.textContent =
        'Berhasil memuat data pendaftaran dari Supabase.';
}

// =====================================
// 10. SUPABASE REALTIME SUBSCRIPTION
// =====================================

let realtimeChannel = null;

async function setupRealtime(user) {
    if (realtimeChannel) {
        await supabase.removeChannel(realtimeChannel);
        realtimeChannel = null;
    }

    realtimeList.replaceChildren();

    if (!user) {
        realtimeStatus.textContent =
            'Login terlebih dahulu untuk mengakses Realtime Database.';
        return;
    }

    try {
        await loadRegistrations(user);

        realtimeChannel = supabase
            .channel(`workshop-${user.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'workshop_registrations',
                    filter: `user_id=eq.${user.id}`,
                },
                (payload) => {
                    displayRegistration(payload.new, true);

                    realtimeStatus.textContent =
                        'Pendaftaran baru berhasil diterima secara realtime!';
                }
            )
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    realtimeStatus.textContent =
                        'Realtime aktif! Menunggu perubahan database...';
                } else if (status === 'CHANNEL_ERROR') {
                    realtimeStatus.textContent =
                        'Gagal menghubungkan Realtime. Periksa konfigurasi Supabase.';
                } else if (status === 'TIMED_OUT') {
                    realtimeStatus.textContent =
                        'Koneksi Realtime timeout. Periksa jaringan internet.';
                }
            });
    } catch (error) {
        realtimeStatus.textContent = error.message;
    }
}

// =====================================
// 11. MENGIRIM FORMULIR KE SUPABASE
// =====================================

registrationForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const {
        data: { user },
        error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
        showMessage(
            registrationMessage,
            'Silakan login terlebih dahulu sebelum mendaftar.',
            true
        );
        return;
    }

    const formData = new FormData(registrationForm);

    const registrationData = {
        user_id: user.id,
        nama: formData.get('nama').trim(),
        email: formData.get('email').trim(),
        telepon: formData.get('telepon').trim(),
        paket: formData.get('paket'),
        instansi: formData.get('instansi').trim(),
    };

    const submitButton = registrationForm.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;
    submitButton.textContent = 'Mengirim pendaftaran...';

    try {
        const { error } = await supabase
            .from('workshop_registrations')
            .insert([registrationData]);

        if (error) throw error;

        showMessage(
            registrationMessage,
            'Pendaftaran berhasil disimpan ke Supabase!'
        );

        registrationForm.reset();
    } catch (error) {
        showMessage(registrationMessage, error.message, true);
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'Daftar Workshop Sekarang';
    }
});

// =====================================
// 12. MEMERIKSA SESSION SAAT HALAMAN DIBUKA
// =====================================

async function initializeAuth() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
        showMessage(authMessage, error.message, true);
        return;
    }

    const user = data.session?.user ?? null;

    updateAuthUI(user);
    await setupRealtime(user);
}

// =====================================
// 13. MEMANTAU PERUBAHAN AUTHENTICATION
// =====================================

supabase.auth.onAuthStateChange((event, session) => {
    const user = session?.user ?? null;

    updateAuthUI(user);

    if (event !== 'INITIAL_SESSION') {
        setTimeout(() => {
            setupRealtime(user);
        }, 0);
    }
});

initializeAuth();

console.log('Supabase Authentication and Realtime initialized!');
