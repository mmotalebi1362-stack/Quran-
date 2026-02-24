(function() {
    const APP_KEY = 'taranom_quran_game_v1';
    const LEAGUE_KEY = 'taranom_league_questions';
    
    const defaultState = {
        users: [], // { id, nationalId, phone, firstName, lastName, fatherName, password, coins: 0, points: 0, progress: { season: 1, stage: 1 }, lastLeaguePlayedDate: null }
        judges: [],
        config: { 
            superAdminPassword: "alireza.mf1387",
            descriptiveDays: { saturday: true, monday: true, wednesday: true },
            leagueStatus: 'auto', // auto, active, locked
            leagueDate: '', // YYYY-MM-DD
            leagueStartTime: '18:00',
            leagueEndTime: '19:00'
        },
        questions: { easy: [], medium: [], hard: [], league: [] }, // { id, text, options: [{text, isCorrect}], audioUrl, videoUrl, timeLimit }
        descriptiveQuestions: [], // { id, text, points, audioUrl, videoUrl, day }
        descriptiveAnswers: [], // { id, userId, qId, text, status, score }
        supportMessages: [], // { id, userId, text, date, reply }
        content: {
            quiz: "در هر مرحله باید به ۶ سوال پاسخ دهید.\nبرای عبور از مرحله باید حداقل نیمی از سوالات را درست پاسخ دهید.\nدر صورت باخت، یکی از قلب‌های شما کسر می‌شود.\nبا پاسخ‌های صحیح متوالی، سکه و امتیاز بیشتری کسب کنید.",
            league: "لیگ جمعه‌ها یک چالش ۲۰ مرحله‌ای است که فقط روزهای جمعه فعال می‌شود.\nهر پاسخ غلط باعث باخت تمام امتیازات جمع‌آوری شده در این دور می‌شود.\nمی‌توانید بعد از هر مرحله با امتیازات خود خارج شوید (خروج امن).\nجوایز لیگ بسیار ارزشمندتر از مراحل عادی است.",
            descriptive: "در این بخش به سوالات تشریحی پاسخ می‌دهید.\nپاسخ‌های شما توسط داوران بررسی و امتیازدهی می‌شود.\nلطفاً پاسخ‌های کامل و دقیق بنویسید.\nامتیاز این بخش به مجموع امتیازات شما اضافه می‌شود."
        }
    };

    let state = loadState();
    let currentUser = null;
    let gameSession = null;
    let adminTab = 'questions';

    function loadState() {
        let s = JSON.parse(JSON.stringify(defaultState));
        
        // 1. Load Main State
        const stored = localStorage.getItem(APP_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            s = { ...s, ...parsed, config: { ...s.config, ...parsed.config }, content: { ...s.content, ...parsed.content } };
            
            // Ensure structure integrity
            if (!s.questions) s.questions = { easy: [], medium: [], hard: [], league: [] };
            if (!s.questions.easy) s.questions.easy = [];
            if (!s.questions.medium) s.questions.medium = [];
            if (!s.questions.hard) s.questions.hard = [];
            
            // Migrations
            if (!s.config.descriptiveDays) s.config.descriptiveDays = { saturday: true, monday: true, wednesday: true };
            if (typeof s.config.leagueOverride !== 'undefined') {
                s.config.leagueStatus = s.config.leagueOverride ? 'active' : 'auto';
                delete s.config.leagueOverride;
            }
            if (!s.config.leagueStatus) s.config.leagueStatus = 'auto';
            if (!s.config.leagueDate) s.config.leagueDate = '';
            if (!s.config.leagueStartTime) s.config.leagueStartTime = '18:00';
            if (!s.config.leagueEndTime) s.config.leagueEndTime = '19:00';

            // Migrate Users
            if (s.users) {
                s.users.forEach(u => {
                    if (!u.completedLevels) u.completedLevels = [];
                    if (!u.ageCategory) u.ageCategory = 'others'; // Default for old users
                    
                    // Backfill completedLevels based on progress
                    if (u.completedLevels.length === 0 && (u.progress.season > 1 || u.progress.stage > 1)) {
                        for (let s = 1; s <= 3; s++) {
                            for (let st = 1; st <= 5; st++) {
                                if (s < u.progress.season || (s === u.progress.season && st < u.progress.stage)) {
                                    u.completedLevels.push(`${s}-${st}`);
                                }
                            }
                        }
                    }
                });
            }
        } else {
            // Seed demo data for normal quiz only
            for(let i=0; i<10; i++) {
                s.questions.easy.push({ id: generateId(), text: `سوال آسان ${i+1}`, options: [{text: "درست", isCorrect: true}, {text: "غلط 1", isCorrect: false}, {text: "غلط 2", isCorrect: false}, {text: "غلط 3", isCorrect: false}] });
                s.questions.medium.push({ id: generateId(), text: `سوال متوسط ${i+1}`, options: [{text: "درست", isCorrect: true}, {text: "غلط 1", isCorrect: false}, {text: "غلط 2", isCorrect: false}, {text: "غلط 3", isCorrect: false}] });
                s.questions.hard.push({ id: generateId(), text: `سوال سخت ${i+1}`, options: [{text: "درست", isCorrect: true}, {text: "غلط 1", isCorrect: false}, {text: "غلط 2", isCorrect: false}, {text: "غلط 3", isCorrect: false}] });
            }
        }

        // 2. Load League Questions (Separate Key)
        const storedLeague = localStorage.getItem(LEAGUE_KEY);
        if (storedLeague) {
            s.questions.league = JSON.parse(storedLeague);
        } else {
            s.questions.league = [];
        }

        return s;
    }

    function saveState() { 
        // Save League Questions Separately
        localStorage.setItem(LEAGUE_KEY, JSON.stringify(state.questions.league));

        // Save Main State (Exclude League Questions to avoid duplication)
        const stateToSave = JSON.parse(JSON.stringify(state));
        stateToSave.questions.league = []; 
        localStorage.setItem(APP_KEY, JSON.stringify(stateToSave)); 
    }

    function generateId() { return Math.random().toString(36).substr(2, 9); }
    function toEnglishDigits(str) {
        if (!str) return '';
        const p = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
        const a = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
        return str.toString().replace(/[۰-۹]/g, w => p.indexOf(w)).replace(/[٠-٩]/g, w => a.indexOf(w));
    }

    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        const colors = { success: 'bg-green-600', error: 'bg-red-600', info: 'bg-brand-teal', warning: 'bg-brand-gold text-brand-dark' };
        toast.className = `${colors[type] || colors.info} text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 transform transition-all duration-300 translate-y-10 opacity-0`;
        toast.innerHTML = `<span class="font-bold">${message}</span>`;
        container.appendChild(toast);
        setTimeout(() => toast.classList.remove('translate-y-10', 'opacity-0'), 10);
        setTimeout(() => { toast.classList.add('translate-y-10', 'opacity-0'); setTimeout(() => toast.remove(), 300); }, 3000);
    }

    function shuffle(array) {
        let currentIndex = array.length, randomIndex;
        while (currentIndex !== 0) {
            randomIndex = Math.floor(Math.random() * currentIndex);
            currentIndex--;
            [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
        }
        return array;
    }

    const app = document.getElementById('app');

    // --- Constants ---
    const HEART_REGEN_TIME = 8 * 60 * 60 * 1000; // 8 hours
    let heartTimerInterval = null;

    let leagueDashboardTimer = null;

    // --- Modal System ---
    window.showInstructionModal = (type, onStart) => {
        const storageKey = `hideInstruction_${type}`;
        if (localStorage.getItem(storageKey) === 'true') {
            onStart();
            return;
        }

        const contentMap = {
            quiz: { title: 'راهنمای بازی (مراحل)', icon: 'book-open' },
            league: { title: 'راهنمای لیگ جمعه', icon: 'swords' },
            descriptive: { title: 'راهنمای سوالات تشریحی', icon: 'pen-tool' }
        };

        const meta = contentMap[type];
        const text = state.content ? state.content[type] : null;
        
        if (!meta || !text) { onStart(); return; }

        const items = text.split('\n').filter(i => i.trim());

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content fade-in">
                <div class="flex items-center gap-3 mb-6 border-b border-brand-gold/20 pb-4">
                    <div class="bg-brand-gold/10 p-3 rounded-xl border border-brand-gold/30">
                        <i data-lucide="${meta.icon}" class="w-6 h-6 text-brand-gold"></i>
                    </div>
                    <h2 class="text-xl font-bold text-white">${meta.title}</h2>
                </div>
                
                <ul class="modal-list text-right" dir="rtl">
                    ${items.map(item => `<li>${item}</li>`).join('')}
                </ul>

                <label class="checkbox-wrapper w-fit ml-auto mb-8 select-none">
                    <input type="checkbox" id="dontShowAgain" class="hidden">
                    <div class="custom-checkbox"></div>
                    <span>دیگر این راهنما را نشان نده</span>
                </label>

                <div class="flex gap-3">
                    <button id="btnModalStart" class="flex-1 bg-brand-gold hover:bg-yellow-500 text-brand-dark font-bold py-3 rounded-xl transition shadow-lg">
                        فهمیدم، شروع بازی
                    </button>
                    <button id="btnModalCancel" class="flex-1 bg-transparent border border-gray-600 text-gray-400 hover:text-white hover:border-gray-400 font-bold py-3 rounded-xl transition">
                        انصراف
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        lucide.createIcons();

        document.getElementById('btnModalStart').onclick = () => {
            if (document.getElementById('dontShowAgain').checked) {
                localStorage.setItem(storageKey, 'true');
            }
            modal.remove();
            onStart();
        };

        document.getElementById('btnModalCancel').onclick = () => {
            modal.remove();
        };
    };

    // --- Navigation System ---
    window.MapsTo = (section) => {
        // Cleanup Game Timer
        if (gameSession && gameSession.timer) {
            clearInterval(gameSession.timer);
            gameSession.timer = null;
        }
        
        // Cleanup League Timer
        if (leagueSession && leagueSession.timer) {
            clearInterval(leagueSession.timer);
            leagueSession.timer = null;
        }

        // Cleanup League Dashboard Timer
        if (leagueDashboardTimer) {
            clearInterval(leagueDashboardTimer);
            leagueDashboardTimer = null;
        }
        
        // Scroll to top
        window.scrollTo(0, 0);

        // Heart Logic & Timer
        if (currentUser && currentUser.role === 'user') {
            updateHeartLogic();
            startHeartTimer();
            // Init Inventory
            if (!currentUser.inventory) {
                currentUser.inventory = { fiftyFifty: 1, skip: 1, doubleChance: 1 };
                saveState();
            }
        } else {
            if (heartTimerInterval) clearInterval(heartTimerInterval);
        }

        const proceed = () => {
            switch(section) {
                case 'login': renderLogin(); break;
                case 'register': renderRegister(); break;
                case 'dashboard': 
                    if(!currentUser) { renderLogin(); return; }
                    renderMainMenu(); 
                    break;
                case 'descriptive': 
                    if(!currentUser) { renderLogin(); return; }
                    renderDescriptive(); 
                    break;
                case 'shop':
                    if(!currentUser) { renderLogin(); return; }
                    if(currentUser.ageCategory === 'kids') { showToast('این بخش برای شما فعال نیست', 'error'); return; }
                    renderShop();
                    break;
                case 'league':
                    if(!currentUser) { renderLogin(); return; }
                    renderLeagueDashboard();
                    break;
                case 'admin': 
                    if(!currentUser) { renderLogin(); return; }
                    renderAdminDashboard(); 
                    break;
                case 'support':
                    if(!currentUser) { renderLogin(); return; }
                    renderSupport();
                    break;
                default:
                    console.error('Unknown section:', section);
                    renderLogin();
            }
        };

        if (section === 'league') {
            if(!currentUser) { renderLogin(); return; }
            window.showInstructionModal('league', proceed);
        } else if (section === 'descriptive') {
            if(!currentUser) { renderLogin(); return; }
            window.showInstructionModal('descriptive', proceed);
        } else {
            proceed();
        }
    };

    function updateHeartLogic() {
        if (!currentUser || currentUser.role !== 'user') return;
        
        // Init properties if missing
        if (typeof currentUser.hearts === 'undefined') currentUser.hearts = 3;
        if (typeof currentUser.maxHearts === 'undefined') currentUser.maxHearts = 3;

        // If full, clear regen time
        if (currentUser.hearts >= currentUser.maxHearts) {
            currentUser.lastHeartRegen = null;
            saveState();
            return;
        }

        // If not full but no regen time, start now (fallback)
        if (!currentUser.lastHeartRegen) {
            currentUser.lastHeartRegen = Date.now();
            saveState();
        }

        const now = Date.now();
        const elapsed = now - currentUser.lastHeartRegen;
        
        if (elapsed >= HEART_REGEN_TIME) {
            const heartsToAdd = Math.floor(elapsed / HEART_REGEN_TIME);
            const newHearts = currentUser.hearts + heartsToAdd;
            
            if (newHearts >= currentUser.maxHearts) {
                currentUser.hearts = currentUser.maxHearts;
                currentUser.lastHeartRegen = null;
            } else {
                currentUser.hearts = newHearts;
                currentUser.lastHeartRegen += heartsToAdd * HEART_REGEN_TIME;
            }
            saveState();
        }
    }

    function startHeartTimer() {
        if (heartTimerInterval) clearInterval(heartTimerInterval);
        
        const updateTimer = () => {
            updateHeartLogic();
            
            const timerEl = document.getElementById('heartTimer');
            const heartCountEl = document.getElementById('heartCountDisplay');

            // Update heart count text if element exists
            if (heartCountEl && currentUser) {
                 // Keep the icon, just update text if possible, or innerHTML
                 heartCountEl.innerHTML = `<i data-lucide="heart" class="w-4 h-4 fill-current"></i> ${currentUser.hearts} قلب`;
                 lucide.createIcons();
            }

            if (!currentUser || currentUser.hearts >= currentUser.maxHearts) {
                if (timerEl) timerEl.innerText = '';
                return;
            }

            if (currentUser.lastHeartRegen) {
                const now = Date.now();
                const elapsed = now - currentUser.lastHeartRegen;
                const remaining = Math.max(0, HEART_REGEN_TIME - elapsed);
                
                const h = Math.floor(remaining / (1000 * 60 * 60));
                const m = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
                const s = Math.floor((remaining % (1000 * 60)) / 1000);
                
                const text = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
                if (timerEl) timerEl.innerText = text;
            }
        };

        updateTimer(); // Run immediately
        heartTimerInterval = setInterval(updateTimer, 1000);
    }

    window.logout = () => {
        currentUser = null;
        if (heartTimerInterval) clearInterval(heartTimerInterval);
        window.MapsTo('login');
    };

    window.renderSupport = () => {
        app.innerHTML = `
            <div class="w-full max-w-2xl fade-in pb-10">
                <div class="glass p-6 rounded-2xl">
                    <div class="flex justify-between items-center mb-6">
                        <h2 class="text-2xl font-bold text-brand-gold flex items-center gap-2"><i data-lucide="life-buoy" class="w-6 h-6"></i> پشتیبانی</h2>
                        <button onclick="window.MapsTo('dashboard')" class="bg-brand-dark border border-brand-teal px-4 py-2 rounded-lg text-sm hover:bg-brand-surface transition">بازگشت</button>
                    </div>
                    <div class="space-y-4">
                        <p class="text-gray-300">مشکل یا پیشنهادی دارید؟ برای ما بنویسید.</p>
                        <textarea id="supportMsg" rows="5" class="w-full bg-brand-dark border border-brand-teal rounded-xl p-4 text-white focus:border-brand-gold outline-none transition" placeholder="پیام شما..."></textarea>
                        <button onclick="window.sendSupport()" class="w-full bg-brand-gold hover:bg-yellow-500 text-brand-dark font-bold py-3 rounded-lg transition">ارسال پیام</button>
                    </div>
                </div>
            </div>
        `;
        lucide.createIcons();
    };

    window.sendSupport = () => {
        const msg = document.getElementById('supportMsg').value.trim();
        if(!msg) return showToast('پیام خالی است', 'warning');
        state.supportMessages.push({ id: generateId(), userId: currentUser.id, text: msg, date: new Date().toISOString() });
        saveState();
        showToast('پیام شما ارسال شد', 'success');
        window.MapsTo('dashboard');
    };

    function renderLogin() {
        app.innerHTML = `
            <div class="glass p-8 rounded-2xl w-full max-w-md fade-in text-center">
                <div class="flex justify-center mb-6"><i data-lucide="moon" class="w-16 h-16 text-brand-gold"></i></div>
                <h1 class="text-3xl font-bold mb-8 text-brand-gold">ترنم قرآن</h1>
                <form id="loginForm" class="space-y-4">
                    <input type="text" id="loginNID" placeholder="کد ملی (۱۰ رقم)" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold transition text-center" dir="ltr">
                    <input type="password" id="loginPass" placeholder="رمز عبور" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold transition text-center" dir="ltr">
                    <button type="submit" class="w-full bg-brand-gold hover:bg-yellow-500 text-brand-dark font-bold py-3 rounded-lg transition shadow-lg">ورود به بازی</button>
                </form>
                <div class="mt-6 border-t border-brand-teal/30 pt-4">
                    <p class="text-sm text-gray-300">حساب کاربری ندارید؟</p>
                    <button id="btnGoRegister" class="text-brand-gold hover:text-yellow-300 font-bold mt-2">ثبت نام کنید</button>
                </div>
            </div>
        `;
        lucide.createIcons();
        document.getElementById('loginForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const nid = toEnglishDigits(document.getElementById('loginNID').value).trim();
            const pass = document.getElementById('loginPass').value;
            if(!nid || !pass) return showToast('لطفا همه فیلدها را پر کنید', 'warning');
            
            if (nid === '1275537839' && pass === state.config.superAdminPassword) {
                currentUser = { role: 'superadmin', firstName: 'مدیر', lastName: 'کل' };
                window.MapsTo('admin'); return;
            }
            const judge = state.judges.find(j => j.nationalId === nid && j.password === pass);
            if (judge) {
                currentUser = judge;
                currentUser.role = 'judge';
                window.MapsTo('admin'); return;
            }
            const user = state.users.find(u => u.nationalId === nid && u.password === pass);
            if (user) {
                currentUser = user;
                currentUser.role = 'user';
                window.MapsTo('dashboard');
            } else {
                showToast('کد ملی یا رمز عبور اشتباه است', 'error');
            }
        });
        document.getElementById('btnGoRegister').addEventListener('click', () => window.MapsTo('register'));
    }

    function renderRegister() {
        app.innerHTML = `
            <div class="glass p-8 rounded-2xl w-full max-w-lg fade-in">
                <h2 class="text-2xl font-bold mb-6 text-center text-brand-gold">ثبت نام در بازی</h2>
                <form id="registerForm" class="space-y-4">
                    <div class="grid grid-cols-2 gap-4">
                        <input type="text" id="regName" placeholder="نام" class="bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold">
                        <input type="text" id="regLName" placeholder="نام خانوادگی" class="bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold">
                    </div>
                    <input type="text" id="regFatherName" placeholder="نام پدر" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold">
                    <input type="text" id="regPhone" placeholder="شماره موبایل" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold text-left" dir="ltr">
                    <input type="text" id="regNID" placeholder="کد ملی (۱۰ رقم)" maxlength="10" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold text-left" dir="ltr">
                    <input type="password" id="regPass" placeholder="رمز عبور (حداقل ۸ کاراکتر)" minlength="8" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold text-left" dir="ltr">
                    
                    <div class="relative">
                        <label class="block text-gray-300 text-sm mb-2">رده سنی خود را انتخاب کنید:</label>
                        <select id="regAgeCategory" class="w-full bg-brand-dark border border-brand-teal rounded-lg px-4 py-3 focus:outline-none focus:border-brand-gold text-white appearance-none">
                            <option value="" disabled selected>انتخاب کنید...</option>
                            <option value="kids">کودکان (۳ الی ۸ سال)</option>
                            <option value="others">سایر سنین (۹ سال به بالا)</option>
                        </select>
                        <div class="absolute inset-y-0 left-0 flex items-center px-2 pointer-events-none top-7">
                            <i data-lucide="chevron-down" class="w-4 h-4 text-gray-400"></i>
                        </div>
                    </div>

                    <button type="submit" class="w-full bg-brand-gold hover:bg-yellow-500 text-brand-dark font-bold py-3 rounded-lg transition mt-4">ثبت نام</button>
                </form>
                <div class="mt-4 text-center"><button id="btnBackLogin" class="text-gray-300 hover:text-white text-sm">بازگشت به ورود</button></div>
            </div>
        `;
        lucide.createIcons();
        document.getElementById('registerForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('regName').value.trim();
            const lname = document.getElementById('regLName').value.trim();
            const fatherName = document.getElementById('regFatherName').value.trim();
            const phone = toEnglishDigits(document.getElementById('regPhone').value).trim();
            const nid = toEnglishDigits(document.getElementById('regNID').value).trim();
            const pass = document.getElementById('regPass').value.trim();
            const ageCategory = document.getElementById('regAgeCategory').value;

            if (!name || !lname || !fatherName || !phone || !nid || !pass || !ageCategory) return showToast('همه فیلدها الزامی هستند', 'error');
            if (nid.length !== 10 || isNaN(nid)) return showToast('کد ملی باید ۱۰ رقم عدد باشد', 'error');
            if (pass.length < 8) return showToast('رمز عبور باید حداقل ۸ کاراکتر باشد', 'error');
            if (state.users.some(u => u.nationalId === nid)) return showToast('این کد ملی قبلاً ثبت شده است', 'error');

            state.users.push({ 
                id: generateId(), 
                nationalId: nid, 
                phone, 
                firstName: name, 
                lastName: lname, 
                fatherName, 
                password: pass, 
                ageCategory: ageCategory, // Save category
                coins: 0, 
                points: 0, 
                progress: { season: 1, stage: 1 },
                completedLevels: [] // Track completed levels
            });
            saveState();
            showToast('ثبت نام با موفقیت انجام شد. وارد شوید.', 'success');
            window.MapsTo('login');
        });
        document.getElementById('btnBackLogin').addEventListener('click', () => window.MapsTo('login'));
    }

    window.startCurrentStage = () => {
        if (currentUser.ageCategory === 'kids') {
             showToast('این بخش برای شما فعال نیست', 'error');
             return;
        }
        const p = currentUser.progress;
        // Check if game is finished (Season > 3)
        if (p.season > 3) {
            showToast('تبریک! شما تمام مراحل را به پایان رسانده‌اید.', 'success');
            return;
        }
        window.startGame(p.season, p.stage);
    };

    function renderMainMenu() {
        const p = currentUser.progress;
        const isKids = currentUser.ageCategory === 'kids';
        
        // Filter users based on category
        const categoryUsers = state.users.filter(u => {
            if (isKids) return u.ageCategory === 'kids';
            return u.ageCategory !== 'kids'; // 'others' or undefined
        });

        // Calculate Rank
        const sortedUsers = [...categoryUsers].sort((a, b) => b.points - a.points || b.coins - a.coins);
        const userRank = sortedUsers.findIndex(u => u.id === currentUser.id) + 1;

        // Generate Map HTML
        const mapHtml = [1, 2, 3].map(season => {
            const isSeasonUnlocked = p.season >= season;
            
            // Theme Config
            let theme = {
                name: 'آسان',
                color: 'yellow',
                border: 'border-yellow-500',
                bg: 'bg-yellow-900/20',
                text: 'text-yellow-400',
                glow: 'shadow-yellow-500/20'
            };
            if (season === 2) theme = { name: 'متوسط', color: 'orange', border: 'border-orange-500', bg: 'bg-orange-900/20', text: 'text-orange-400', glow: 'shadow-orange-500/20' };
            if (season === 3) theme = { name: 'سخت', color: 'red', border: 'border-red-600', bg: 'bg-red-900/20', text: 'text-red-500', glow: 'shadow-red-500/20' };

            return `
            <div class="glass p-1 rounded-[2rem] border-2 ${isSeasonUnlocked ? theme.border : 'border-gray-700 opacity-60 grayscale'} ${theme.bg} relative overflow-hidden transition-all duration-500 group hover:shadow-2xl">
                <div class="absolute inset-0 bg-gradient-to-b from-transparent to-black/20 pointer-events-none"></div>
                <div class="p-5 relative z-10">
                    <div class="flex justify-between items-center mb-8 px-2">
                        <h3 class="${theme.text} font-bold text-xl flex items-center gap-2 drop-shadow-md">
                            <div class="p-2 rounded-lg bg-brand-dark/40 backdrop-blur"><i data-lucide="${season === 1 ? 'feather' : season === 2 ? 'zap' : 'flame'}" class="w-6 h-6"></i></div>
                            فصل ${season}: ${theme.name}
                        </h3>
                        ${!isSeasonUnlocked ? '<div class="bg-brand-dark/50 p-2 rounded-full"><i data-lucide="lock" class="w-5 h-5 text-gray-500"></i></div>' : ''}
                    </div>

                    <div class="relative flex justify-between items-center px-4 pb-4 game-map-container">
                        <!-- Dotted Trail -->
                        <div class="absolute top-1/2 left-8 right-8 h-1 border-t-4 border-dotted ${isSeasonUnlocked ? theme.text : 'border-gray-600'} opacity-30 -z-10 transform -translate-y-1/2 dotted-trail"></div>
                        
                        ${[1, 2, 3, 4, 5].map(stage => {
                            const levelId = `${season}-${stage}`;
                            // Use completedLevels as primary source of truth for completion
                            const isCompleted = currentUser.completedLevels && currentUser.completedLevels.includes(levelId);
                            const isCurrent = !isCompleted && (p.season === season && p.stage === stage);
                            const isUnlocked = isCompleted || isCurrent;
                            
                            let btnClass = "w-12 h-12 md:w-14 md:h-14 rounded-full flex items-center justify-center font-bold text-lg border-4 transition-all duration-300 relative z-10 shadow-xl level-btn flex-shrink-0 ";
                            
                            if (isCompleted) {
                                btnClass += `bg-brand-gold border-yellow-600 text-brand-dark scale-100 hover:scale-110 shadow-[0_0_15px_rgba(212,175,55,0.5)]`;
                            } else if (isCurrent) {
                                btnClass += `bg-brand-dark border-${theme.color}-500 ${theme.text} ${theme.glow} shadow-[0_0_20px_currentColor] scale-125 animate-pulse z-20`;
                            } else if (isUnlocked) {
                                btnClass += `bg-gray-800 border-${theme.color}-500/30 text-gray-400 hover:border-${theme.color}-500 hover:text-white hover:scale-110 cursor-pointer`;
                            } else {
                                btnClass += "bg-gray-900 border-gray-700 text-gray-600 cursor-not-allowed";
                            }

                            return `
                                <button ${!isUnlocked ? 'disabled' : ''} onclick="window.startGame(${season}, ${stage})" class="${btnClass}">
                                    ${isCompleted ? '<i data-lucide="check" class="w-6 h-6"></i>' : !isUnlocked ? '<i data-lucide="lock" class="w-4 h-4"></i>' : stage}
                                </button>
                            `;
                        }).join('')}
                    </div>
                </div>
            </div>
            `;
        }).join('');

        let contentHtml = '';

        if (isKids) {
            // --- Kids Dashboard ---
            contentHtml = `
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start justify-center">
                    
                    <!-- Main Actions (Centered) -->
                    <div class="lg:col-span-8 space-y-6">
                        <div class="glass p-8 rounded-3xl border-2 border-brand-teal flex flex-col items-center justify-center text-center min-h-[400px] relative overflow-hidden">
                             <div class="absolute inset-0 bg-brand-teal/5 pointer-events-none"></div>
                             <h3 class="text-brand-gold font-bold mb-8 text-3xl relative z-10"><i data-lucide="smile" class="w-12 h-12 inline-block mb-2 text-yellow-400"></i> خوش آمدید قهرمان کوچک!</h3>
                             
                             <button onclick="window.MapsTo('descriptive')" class="w-full max-w-md relative group overflow-hidden bg-brand-teal border-4 border-brand-gold text-white font-bold py-8 rounded-3xl shadow-[0_0_30px_rgba(212,175,55,0.3)] hover:shadow-[0_0_50px_rgba(212,175,55,0.6)] transition-all transform hover:-translate-y-2 hover:scale-105 mb-6">
                                <div class="absolute inset-0 bg-brand-gold/20 animate-pulse"></div>
                                <span class="relative z-10 flex flex-col items-center justify-center gap-4 text-2xl">
                                    <i data-lucide="pen-tool" class="w-16 h-16"></i> 
                                    سوالات تشریحی
                                </span>
                            </button>

                            <button onclick="window.MapsTo('support')" class="text-gray-400 hover:text-white flex items-center gap-2 transition bg-brand-dark/50 px-6 py-3 rounded-xl border border-gray-600 hover:border-gray-400">
                                <i data-lucide="life-buoy" class="w-5 h-5"></i> پشتیبانی
                            </button>
                        </div>
                    </div>

                    <!-- Left Sidebar (Kids Leaderboard) -->
                    <div class="lg:col-span-4">
                        <div class="glass p-6 rounded-2xl sticky top-28 border-2 border-brand-gold/30">
                            <h3 class="text-brand-gold font-bold mb-6 flex items-center gap-2 text-2xl border-b border-gray-700 pb-4"><i data-lucide="trophy" class="w-8 h-8 text-yellow-400"></i> برترین‌های کودکان</h3>
                            <div class="space-y-3 max-h-[600px] overflow-y-auto custom-scrollbar pr-2">
                                ${sortedUsers.slice(0, 10).map((u, i) => {
                                    let rankDisplay = `<span class="w-8 h-8 rounded-full bg-gray-700 text-sm flex items-center justify-center text-gray-300 font-mono font-bold">${i+1}</span>`;
                                    let rowClass = "border-gray-700/30 bg-brand-dark/30 hover:bg-brand-dark/50";
                                    let textClass = "text-gray-300";
                                    
                                    if (i === 0) {
                                        rankDisplay = `<i data-lucide="crown" class="w-8 h-8 text-yellow-400 fill-current drop-shadow-md"></i>`;
                                        rowClass = "border-yellow-500/40 bg-gradient-to-r from-yellow-900/20 to-transparent";
                                        textClass = "text-yellow-100 font-bold text-lg";
                                    } else if (i === 1) {
                                        rankDisplay = `<i data-lucide="medal" class="w-8 h-8 text-gray-300 fill-current drop-shadow-md"></i>`;
                                        rowClass = "border-gray-400/30 bg-gradient-to-r from-gray-800/40 to-transparent";
                                        textClass = "text-gray-100 font-bold text-lg";
                                    } else if (i === 2) {
                                        rankDisplay = `<i data-lucide="medal" class="w-8 h-8 text-orange-400 fill-current drop-shadow-md"></i>`;
                                        rowClass = "border-orange-500/30 bg-gradient-to-r from-orange-900/20 to-transparent";
                                        textClass = "text-orange-100 font-bold text-lg";
                                    }

                                    return `
                                    <div class="flex items-center justify-between p-4 rounded-2xl border ${rowClass} ${u.id === currentUser.id ? 'ring-2 ring-brand-gold shadow-[0_0_15px_rgba(212,175,55,0.3)] transform scale-[1.02]' : ''} transition-all">
                                        <div class="flex items-center gap-4">
                                            <div class="flex-shrink-0">${rankDisplay}</div>
                                            <div class="flex flex-col">
                                                <span class="${textClass} truncate max-w-[150px]">${u.firstName} ${u.lastName}</span>
                                                <span class="text-xs text-gray-500 font-mono">${u.nationalId.substring(0,3)}***${u.nationalId.substring(7)}</span>
                                            </div>
                                        </div>
                                        <div class="flex flex-col items-end">
                                            <span class="text-sm font-bold text-brand-gold flex items-center gap-1">${u.points} <i data-lucide="star" class="w-4 h-4 fill-current"></i></span>
                                        </div>
                                    </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    </div>

                </div>
            `;
        } else {
            // --- Adults/Others Dashboard (Existing) ---
            contentHtml = `
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    
                    <!-- Right Sidebar (Navigation) -->
                    <div class="lg:col-span-3 space-y-4">
                        <div class="glass p-5 rounded-2xl sticky top-28">
                            <h3 class="text-brand-gold font-bold mb-4 flex items-center gap-2 text-lg"><i data-lucide="menu" class="w-5 h-5"></i> منوی بازی</h3>
                            <div class="space-y-3">
                                <button onclick="window.startCurrentStage()" class="w-full bg-gradient-to-r from-brand-gold to-yellow-600 text-brand-dark font-bold py-4 rounded-xl shadow-lg hover:scale-105 transition flex items-center justify-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100" ${currentUser.hearts <= 0 ? 'disabled' : ''}>
                                    <i data-lucide="play" class="w-5 h-5 group-hover:fill-current"></i> ادامه بازی
                                </button>
                                ${currentUser.hearts <= 0 ? '<p class="text-xs text-red-400 text-center">قلبهای شما تمام شده است. ۸ ساعت صبر کنید یا از فروشگاه تهیه کنید.</p>' : ''}
                                
                                <button onclick="window.MapsTo('descriptive')" class="w-full relative group overflow-hidden bg-brand-teal/40 border-2 border-brand-gold text-white font-bold py-4 rounded-xl shadow-[0_0_15px_rgba(212,175,55,0.2)] hover:shadow-[0_0_25px_rgba(212,175,55,0.5)] transition-all transform hover:-translate-y-1">
                                    <div class="absolute inset-0 bg-brand-gold/5 animate-pulse"></div>
                                    <span class="relative z-10 flex items-center justify-center gap-2"><i data-lucide="pen-tool" class="w-5 h-5"></i> سوالات تشریحی</span>
                                </button>

                                <button id="btnLeague" onclick="window.MapsTo('league')" class="w-full relative group overflow-hidden bg-purple-900/40 border-2 border-purple-500 text-white font-bold py-4 rounded-xl shadow-[0_0_15px_rgba(168,85,247,0.2)] hover:shadow-[0_0_25px_rgba(168,85,247,0.5)] transition-all transform hover:-translate-y-1">
                                    <div class="absolute inset-0 bg-purple-500/10 animate-pulse"></div>
                                    <span id="leagueBtnContent" class="relative z-10 flex flex-col items-center justify-center gap-1">
                                        <span class="flex items-center gap-2"><i data-lucide="swords" class="w-5 h-5"></i> لیگ جمعه‌ها</span>
                                        <span id="leagueTimer" class="text-xs text-purple-300 font-mono"></span>
                                    </span>
                                </button>

                                <button onclick="window.MapsTo('shop')" class="w-full bg-brand-dark/40 hover:bg-brand-dark border border-gray-600 text-gray-300 hover:text-white py-3 rounded-xl transition flex items-center justify-center gap-2">
                                    <i data-lucide="shopping-bag" class="w-5 h-5"></i> فروشگاه
                                </button>

                                <button onclick="window.MapsTo('support')" class="w-full bg-brand-dark/40 hover:bg-brand-dark border border-gray-600 text-gray-300 hover:text-white py-3 rounded-xl transition flex items-center justify-center gap-2">
                                    <i data-lucide="life-buoy" class="w-5 h-5"></i> پشتیبانی
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Center (Game Map) -->
                    <div class="lg:col-span-6 space-y-6">
                         ${mapHtml}
                    </div>

                    <!-- Left Sidebar (Leaderboard) -->
                    <div class="lg:col-span-3">
                        <div class="glass p-5 rounded-2xl sticky top-28">
                            <h3 class="text-brand-gold font-bold mb-4 flex items-center gap-2 text-lg border-b border-gray-700 pb-3"><i data-lucide="trophy" class="w-5 h-5"></i> برترین‌ها</h3>
                            <div class="space-y-2 max-h-[600px] overflow-y-auto custom-scrollbar pr-1">
                                ${sortedUsers.slice(0, 10).map((u, i) => {
                                    let rankDisplay = `<span class="w-6 h-6 rounded-full bg-gray-700 text-xs flex items-center justify-center text-gray-300 font-mono font-bold">${i+1}</span>`;
                                    let rowClass = "border-gray-700/30 bg-brand-dark/30 hover:bg-brand-dark/50";
                                    let textClass = "text-gray-300";
                                    
                                    if (i === 0) {
                                        rankDisplay = `<i data-lucide="crown" class="w-6 h-6 text-yellow-400 fill-current drop-shadow-md"></i>`;
                                        rowClass = "border-yellow-500/40 bg-gradient-to-r from-yellow-900/20 to-transparent";
                                        textClass = "text-yellow-100 font-bold";
                                    } else if (i === 1) {
                                        rankDisplay = `<i data-lucide="medal" class="w-6 h-6 text-gray-300 fill-current drop-shadow-md"></i>`;
                                        rowClass = "border-gray-400/30 bg-gradient-to-r from-gray-800/40 to-transparent";
                                        textClass = "text-gray-100 font-bold";
                                    } else if (i === 2) {
                                        rankDisplay = `<i data-lucide="medal" class="w-6 h-6 text-orange-400 fill-current drop-shadow-md"></i>`;
                                        rowClass = "border-orange-500/30 bg-gradient-to-r from-orange-900/20 to-transparent";
                                        textClass = "text-orange-100 font-bold";
                                    }

                                    return `
                                    <div class="flex items-center justify-between p-3 rounded-xl border ${rowClass} ${u.id === currentUser.id ? 'ring-1 ring-brand-gold shadow-[0_0_10px_rgba(212,175,55,0.2)]' : ''} transition-all">
                                        <div class="flex items-center gap-3">
                                            <div class="flex-shrink-0">${rankDisplay}</div>
                                            <div class="flex flex-col">
                                                <span class="text-sm ${textClass} truncate max-w-[100px]">${u.firstName} ${u.lastName}</span>
                                                <span class="text-[10px] text-gray-500 font-mono">${u.nationalId.substring(0,3)}***${u.nationalId.substring(7)}</span>
                                            </div>
                                        </div>
                                        <div class="flex flex-col items-end">
                                            <span class="text-xs font-bold text-brand-gold flex items-center gap-1">${u.points} <i data-lucide="star" class="w-3 h-3"></i></span>
                                        </div>
                                    </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    </div>

                </div>
            `;
        }

        app.innerHTML = `
            <div class="w-full max-w-[1400px] mx-auto pb-10 fade-in">
                <!-- Top Profile Summary -->
                <div class="glass p-4 rounded-2xl mb-6 flex justify-between items-center bg-brand-dark/80 backdrop-blur-xl border border-brand-gold/30 sticky top-4 z-40 shadow-xl">
                    <div class="flex items-center gap-4">
                        <div class="relative">
                            <div class="w-16 h-16 bg-brand-gold rounded-full flex items-center justify-center text-brand-dark font-bold text-2xl border-4 border-white shadow-lg">
                                ${currentUser.firstName[0]}
                            </div>
                            <div class="absolute -bottom-2 -right-2 bg-brand-teal text-white text-xs font-bold px-2 py-1 rounded-full border border-brand-gold shadow-sm">#${userRank}</div>
                        </div>
                        <div>
                            <h2 class="font-bold text-white text-xl flex items-center gap-2">
                                ${currentUser.firstName} ${currentUser.lastName}
                                ${isKids ? '<span class="text-xs bg-brand-teal border border-brand-gold px-2 py-0.5 rounded-full text-brand-gold">کودک</span>' : ''}
                            </h2>
                            <div class="flex gap-4 mt-1 text-sm">
                                <span class="text-brand-gold flex items-center gap-1 font-bold bg-brand-dark/50 px-2 py-1 rounded-lg"><i data-lucide="star" class="w-4 h-4 fill-current"></i> ${currentUser.points} ستاره</span>
                                ${!isKids ? `
                                <span class="text-gray-300 flex items-center gap-1 font-bold bg-brand-dark/50 px-2 py-1 rounded-lg"><i data-lucide="coins" class="w-4 h-4 text-yellow-500 fill-current"></i> ${currentUser.coins} سکه</span>
                                <span id="heartCountDisplay" class="text-red-500 flex items-center gap-1 font-bold bg-brand-dark/50 px-2 py-1 rounded-lg">
                                    <i data-lucide="heart" class="w-4 h-4 fill-current"></i> ${currentUser.hearts} قلب
                                </span>
                                <span id="heartTimer" class="text-xs text-red-400 font-mono flex items-center"></span>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                    <button onclick="window.logout()" class="bg-red-500/10 hover:bg-red-500/20 text-red-400 px-4 py-2 rounded-xl transition flex items-center gap-2 border border-red-500/20">
                        <i data-lucide="log-out" class="w-5 h-5"></i> <span class="hidden md:inline">خروج</span>
                    </button>
                </div>

                ${contentHtml}
            </div>
        `;
        lucide.createIcons();
        if (!isKids) startLeagueDashboardTimer();
    }

    function startLeagueDashboardTimer() {
        if (leagueDashboardTimer) clearInterval(leagueDashboardTimer);
        
        const update = () => {
            // 1. Sync State with LocalStorage (Admin might have changed settings)
            const stored = localStorage.getItem(APP_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                state.config = { ...state.config, ...parsed.config };
            }

            const now = new Date();
            const timerEl = document.getElementById('leagueTimer');
            const btnContent = document.getElementById('leagueBtnContent');
            const btn = document.getElementById('btnLeague');

            if (!timerEl || !btnContent) return;

            const { leagueStatus, leagueDate, leagueStartTime, leagueEndTime } = state.config;
            let isOpen = false;
            let message = '';

            if (leagueStatus === 'active') {
                isOpen = true;
                message = 'LIVE - در حال برگزاری';
            } else if (leagueStatus === 'locked') {
                isOpen = false;
                message = 'بسته شده توسط مدیر';
            } else {
                // Auto Mode
                if (!leagueDate || !leagueStartTime || !leagueEndTime) {
                    isOpen = false;
                    message = 'زمان‌بندی نشده';
                } else {
                    const start = new Date(`${leagueDate}T${leagueStartTime}`);
                    const end = new Date(`${leagueDate}T${leagueEndTime}`);
                    
                    if (now >= start && now <= end) {
                        isOpen = true;
                        message = 'LIVE - در حال برگزاری';
                    } else if (now < start) {
                        isOpen = false;
                        const diff = start - now;
                        const d = Math.floor(diff / (1000 * 60 * 60 * 24));
                        const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                        const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                        
                        if (d > 0) message = `${d} روز تا شروع`;
                        else if (h > 0) message = `${h} ساعت تا شروع`;
                        else message = `${m} دقیقه تا شروع`;
                    } else {
                        isOpen = false;
                        message = 'پایان یافته';
                    }
                }
            }

            if (isOpen) {
                timerEl.innerHTML = `<span class="text-green-400 font-bold animate-pulse">${message}</span>`;
                if (btn) {
                    btn.classList.add('border-green-500', 'shadow-[0_0_20px_rgba(34,197,94,0.4)]');
                    btn.classList.remove('border-purple-500', 'opacity-70');
                    btn.disabled = false;
                }
            } else {
                timerEl.innerText = message;
                if (btn) {
                    btn.classList.remove('border-green-500', 'shadow-[0_0_20px_rgba(34,197,94,0.4)]');
                    btn.classList.add('border-purple-500');
                    // Optional: Visual indication of locked state
                    if (leagueStatus === 'locked' || message === 'پایان یافته') {
                         btn.classList.add('opacity-70');
                    } else {
                         btn.classList.remove('opacity-70');
                    }
                }
            }
        };

        update();
        leagueDashboardTimer = setInterval(update, 60000); // Update every minute
    }

    window.startGame = (season, stage) => {
        // Kids Protection
        if (currentUser.ageCategory === 'kids') {
            alert('این بخش مخصوص بزرگسالان است');
            window.MapsTo('descriptive');
            return;
        }

        // Check if level is completed
        const levelId = `${season}-${stage}`;
        if (currentUser.completedLevels && currentUser.completedLevels.includes(levelId)) {
            alert('این مرحله را قبلاً با موفقیت گذرانده‌اید!');
            return;
        }

        if (currentUser.ageCategory !== 'kids' && currentUser.hearts <= 0) {
            showToast('قلبهای شما تمام شده است', 'error');
            return;
        }

        window.showInstructionModal('quiz', () => {
            const diffMap = {1: 'easy', 2: 'medium', 3: 'hard'};
            const diff = diffMap[season];
            const pool = state.questions[diff];
            
            if (pool.length < 6) {
                showToast('سوالات کافی برای این مرحله وجود ندارد. به مدیر اطلاع دهید.', 'error');
                return;
            }

            // Select 6 random questions
            const shuffledPool = shuffle([...pool]);
            const selectedQs = shuffledPool.slice(0, 6).map(q => ({
                ...q,
                options: shuffle([...q.options]) // Shuffle options
            }));

            gameSession = {
                season, stage, diff,
                questions: selectedQs,
                currentQIndex: 0,
                correctCount: 0,
                consecutiveCorrect: 0,
                timer: null,
                timeLeft: 10
            };

            renderGame();
        });
    };

    function renderGame() {
        const q = gameSession.questions[gameSession.currentQIndex];
        
        app.innerHTML = `
            <div class="w-full max-w-2xl fade-in">
                <div class="glass p-6 rounded-3xl relative overflow-hidden">
                    <div class="flex justify-between items-center mb-6">
                        <span class="bg-brand-dark px-4 py-1 rounded-full text-brand-gold font-bold text-sm border border-brand-gold">مرحله ${gameSession.stage}</span>
                        <div class="flex items-center gap-4">
                            <span class="text-white font-bold">سوال ${gameSession.currentQIndex + 1} از 6</span>
                            ${currentUser.ageCategory !== 'kids' ? `
                            <span id="heartCountDisplay" class="text-red-500 flex items-center gap-1 font-bold bg-brand-dark/50 px-2 py-1 rounded-lg text-xs">
                                <i data-lucide="heart" class="w-3 h-3 fill-current"></i> ${currentUser.hearts}
                            </span>
                            <span id="heartTimer" class="text-xs text-red-400 font-mono flex items-center"></span>
                            ` : ''}
                        </div>
                        <button onclick="window.quitGame()" class="text-gray-400 hover:text-red-400 transition"><i data-lucide="x" class="w-6 h-6"></i></button>
                    </div>
                    
                    <!-- Timer -->
                    <div class="mb-6">
                        <div class="flex justify-between text-xs mb-1">
                            <span class="text-gray-300">زمان باقیمانده</span>
                            <span id="timerText" class="text-brand-gold font-bold">10 ثانیه</span>
                        </div>
                        <div class="w-full bg-brand-dark rounded-full h-2 overflow-hidden">
                            <div id="timerBar" class="bg-brand-gold h-2 rounded-full timer-bar" style="width: 100%"></div>
                        </div>
                    </div>

                    <!-- Multimedia -->
                    ${q.videoUrl ? `
                        <div class="mb-4 rounded-xl overflow-hidden border border-brand-teal">
                            ${q.videoUrl.includes('<iframe') ? q.videoUrl : `<video controls class="w-full aspect-video"><source src="${q.videoUrl}" type="video/mp4"></video>`}
                        </div>
                    ` : ''}
                    ${q.audioUrl ? `
                        <div class="mb-4 bg-brand-dark p-3 rounded-xl border border-brand-teal">
                            ${q.audioUrl.includes('<iframe') ? q.audioUrl : `<audio controls class="w-full h-10"><source src="${q.audioUrl}" type="audio/mpeg"></audio>`}
                        </div>
                    ` : ''}

                    <h3 class="text-xl md:text-2xl font-bold text-white mb-8 leading-relaxed text-center">${q.text}</h3>
                    
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4" id="optionsContainer">
                        ${q.options.map((opt, idx) => `
                            <button onclick="window.selectOption(${idx})" class="bg-brand-dark hover:bg-brand-surface border border-brand-teal text-white p-4 rounded-xl font-bold transition transform hover:scale-105 text-center">
                                ${opt.text}
                            </button>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        lucide.createIcons();
        startTimer();
    }

    function startTimer() {
        const q = gameSession.questions[gameSession.currentQIndex];
        const maxTime = q.timeLimit || 10;
        gameSession.timeLeft = maxTime;
        
        const timerBar = document.getElementById('timerBar');
        const timerText = document.getElementById('timerText');
        
        if(timerText) timerText.innerText = `${maxTime} ثانیه`;
        if(timerBar) timerBar.style.width = '100%';

        if(gameSession.timer) clearInterval(gameSession.timer);
        
        gameSession.timer = setInterval(() => {
            gameSession.timeLeft--;
            if(timerBar) timerBar.style.width = `${(gameSession.timeLeft / maxTime) * 100}%`;
            if(timerText) timerText.innerText = `${gameSession.timeLeft} ثانیه`;
            
            if (gameSession.timeLeft <= 0) {
                clearInterval(gameSession.timer);
                handleAnswer(false); // Time out = wrong
            }
        }, 1000);
    }

    window.selectOption = (idx) => {
        clearInterval(gameSession.timer);
        const q = gameSession.questions[gameSession.currentQIndex];
        const isCorrect = q.options[idx].isCorrect;
        
        // Visual feedback
        const btns = document.getElementById('optionsContainer').children;
        for(let i=0; i<btns.length; i++) {
            btns[i].disabled = true;
            if(q.options[i].isCorrect) {
                btns[i].classList.remove('bg-brand-dark', 'border-brand-teal');
                btns[i].classList.add('bg-green-600', 'border-green-500');
            } else if (i === idx && !isCorrect) {
                btns[i].classList.remove('bg-brand-dark', 'border-brand-teal');
                btns[i].classList.add('bg-red-600', 'border-red-500', 'wrong-anim');
            }
        }
        
        setTimeout(() => handleAnswer(isCorrect), 1500);
    };

    function handleAnswer(isCorrect) {
        const q = gameSession.questions[gameSession.currentQIndex];
        
        if (isCorrect) {
            gameSession.correctCount++;
            gameSession.consecutiveCorrect++;
            
            const points = q.points || 10;
            const coins = q.coins || 5;
            
            currentUser.points += points;
            currentUser.coins += coins;
            
            showToast(`+${points} امتیاز و +${coins} سکه!`, 'success');
        } else {
            gameSession.consecutiveCorrect = 0;
        }

        gameSession.currentQIndex++;
        
        if (gameSession.currentQIndex >= 6) {
            finishStage();
        } else {
            renderGame();
        }
    }

    function finishStage() {
        const stg = gameSession.stage;
        let passed = false;
        
        if (stg === 1) passed = gameSession.correctCount >= 2;
        else if (stg === 2 || stg === 3) passed = gameSession.consecutiveCorrect >= 3 || gameSession.correctCount >= 3; // Simplified: just need 3 consecutive at some point, but tracking it perfectly requires checking history. Let's use correctCount >=3 for simplicity or stick to consecutive. Wait, if they got 3 consecutive, consecutiveCorrect would be >=3. But if they got it early and then failed, consecutiveCorrect is 0. Let's check if they ever hit the streak.
        // Actually, let's just use correctCount for simplicity in this demo, or implement a maxStreak variable.
        // Let's use correctCount to be fair: Stage 1: 2, Stage 2-3: 3, Stage 4-5: 4.
        if (stg === 1) passed = gameSession.correctCount >= 2;
        else if (stg === 2 || stg === 3) passed = gameSession.correctCount >= 3;
        else passed = gameSession.correctCount >= 4;

        if (passed) {
            currentUser.points += 100;
            
            // Track completed levels
            const levelId = `${gameSession.season}-${gameSession.stage}`;
            if (!currentUser.completedLevels) currentUser.completedLevels = [];
            if (!currentUser.completedLevels.includes(levelId)) {
                currentUser.completedLevels.push(levelId);
            }

            // Advance progress
            if (currentUser.progress.season === gameSession.season && currentUser.progress.stage === gameSession.stage) {
                if (gameSession.stage < 5) {
                    currentUser.progress.stage++;
                } else if (gameSession.season < 3) {
                    currentUser.progress.season++;
                    currentUser.progress.stage = 1;
                } else {
                    currentUser.progress.season = 4; // Game Completed
                    currentUser.progress.stage = 1;
                }
            }
            saveState();
            
            app.innerHTML = `
                <div class="glass p-8 rounded-3xl text-center fade-in max-w-md w-full">
                    <i data-lucide="trophy" class="w-20 h-20 text-brand-gold mx-auto mb-4"></i>
                    <h2 class="text-3xl font-bold text-white mb-2">مرحله با موفقیت طی شد!</h2>
                    <p class="text-brand-teal font-bold mb-6">+100 امتیاز</p>
                    <p class="text-gray-300 mb-8">شما ${gameSession.correctCount} پاسخ صحیح داشتید.</p>
                    <div class="space-y-3">
                        <button onclick="window.startCurrentStage()" class="w-full bg-brand-gold hover:bg-yellow-500 text-brand-dark font-bold py-3 rounded-lg transition">ادامه مراحل</button>
                        <button onclick="window.MapsTo('dashboard')" class="w-full bg-brand-dark border border-brand-teal hover:bg-brand-surface text-white font-bold py-3 rounded-lg transition">بازگشت به نقشه</button>
                    </div>
                </div>
            `;
        } else {
            // Failed
            if (currentUser.ageCategory !== 'kids') {
                if (currentUser.hearts === currentUser.maxHearts) {
                    currentUser.lastHeartRegen = Date.now();
                }
                currentUser.hearts = Math.max(0, currentUser.hearts - 1);
                saveState(); 
            }
            
            app.innerHTML = `
                <div class="glass p-8 rounded-3xl text-center fade-in max-w-md w-full">
                    <i data-lucide="heart-crack" class="w-20 h-20 text-red-500 mx-auto mb-4"></i>
                    <h2 class="text-2xl font-bold text-white mb-2">متاسفانه مرحله را پاس نکردید</h2>
                    ${currentUser.ageCategory !== 'kids' ? '<p class="text-red-400 font-bold mb-6">-1 قلب</p>' : ''}
                    <p class="text-gray-300 mb-8">شما ${gameSession.correctCount} پاسخ صحیح داشتید.</p>
                    <button onclick="window.MapsTo('dashboard')" class="w-full bg-brand-teal hover:bg-teal-600 text-white font-bold py-3 rounded-lg transition">بازگشت به نقشه</button>
                </div>
            `;
        }
        lucide.createIcons();
    }

    window.quitGame = () => {
        if(gameSession.timer) clearInterval(gameSession.timer);
        if (currentUser.ageCategory !== 'kids') {
            if (currentUser.hearts === currentUser.maxHearts) {
                currentUser.lastHeartRegen = Date.now();
            }
            currentUser.hearts = Math.max(0, currentUser.hearts - 1);
            saveState(); 
            showToast('شما از بازی خارج شدید. -1 قلب', 'error');
        } else {
            showToast('شما از بازی خارج شدید.', 'info');
        }
        window.MapsTo('dashboard');
    };

    // --- Descriptive Questions ---
    window.renderDescriptive = (selectedDay = 'saturday') => {
        const days = [
            { id: 'saturday', label: 'شنبه' },
            { id: 'monday', label: 'دوشنبه' },
            { id: 'wednesday', label: 'چهارشنبه' }
        ];

        const isLocked = !state.config.descriptiveDays[selectedDay];
        const filteredQuestions = state.descriptiveQuestions.filter(q => {
            const dayMatch = (q.day || 'saturday') === selectedDay;
            const userCat = currentUser.ageCategory || 'others';
            const qCat = q.category || 'both';
            
            if (!dayMatch) return false;
            if (qCat === 'both') return true;
            return qCat === userCat;
        });

        app.innerHTML = `
            <div class="w-full max-w-4xl fade-in pb-10">
                <div class="flex justify-between items-center mb-6 sticky top-0 z-30 bg-brand-dark/90 backdrop-blur p-4 rounded-xl border border-brand-teal/30">
                    <h2 class="text-2xl font-bold text-brand-gold flex items-center gap-2"><i data-lucide="pen-tool" class="w-6 h-6"></i> سوالات تشریحی</h2>
                    <button onclick="window.MapsTo('dashboard')" class="bg-brand-dark border border-brand-teal px-4 py-2 rounded-lg text-sm hover:bg-brand-surface transition flex items-center gap-2"><i data-lucide="arrow-right" class="w-4 h-4"></i> بازگشت به منو</button>
                </div>

                <!-- Instructions Reminder -->
                <div class="bg-brand-dark/50 border border-brand-gold/30 p-4 rounded-xl mb-6 text-sm text-gray-300">
                    <p class="flex items-center gap-2 text-brand-gold font-bold mb-2"><i data-lucide="info" class="w-4 h-4"></i> توجه:</p>
                    <ul class="list-disc list-inside space-y-1">
                        ${state.content.descriptive.split('\n').map(l=>`<li>${l}</li>`).join('')}
                    </ul>
                </div>

                <!-- Day Selection -->
                <div class="grid grid-cols-3 gap-4 mb-8">
                    ${days.map(d => {
                        const isDayLocked = !state.config.descriptiveDays[d.id];
                        const isSelected = selectedDay === d.id;
                        return `
                        <button onclick="${isDayLocked ? '' : `window.renderDescriptive('${d.id}')`}" 
                                ${isDayLocked ? 'disabled' : ''}
                                class="py-4 rounded-xl font-bold text-lg transition relative overflow-hidden 
                                ${isSelected ? 'bg-brand-teal text-white shadow-[0_0_15px_rgba(20,184,166,0.5)] border border-brand-gold' : 
                                  isDayLocked ? 'bg-gray-800 text-gray-600 border border-gray-700 cursor-not-allowed opacity-50' : 
                                  'bg-brand-dark text-gray-400 border border-gray-700 hover:bg-brand-surface'}">
                            ${d.label}
                            ${isDayLocked ? '<i data-lucide="lock" class="w-4 h-4 absolute top-2 left-2 text-red-500"></i>' : ''}
                            ${isSelected ? '<div class="absolute inset-0 bg-brand-gold/10 animate-pulse"></div>' : ''}
                        </button>
                    `}).join('')}
                </div>

                <div class="space-y-6">
                    ${isLocked ? `
                        <div class="text-center py-10 glass rounded-2xl border border-red-500/30">
                            <i data-lucide="lock" class="w-12 h-12 text-red-500 mx-auto mb-4"></i>
                            <p class="text-red-400 font-bold">این بخش موقتاً توسط مدیر بسته شده است.</p>
                        </div>
                    ` : filteredQuestions.length === 0 ? '<p class="text-center text-gray-400 py-10 glass rounded-2xl">سوالی برای این روز وجود ندارد.</p>' : filteredQuestions.map(q => {
                        const ans = state.descriptiveAnswers.find(a => a.qId === q.id && a.userId === currentUser.id);
                        return `
                        <div class="glass p-6 rounded-2xl">
                            <div class="flex justify-between mb-4">
                                <h3 class="font-bold text-lg text-white">${q.text}</h3>
                                <span class="text-brand-gold text-sm font-bold bg-brand-dark px-3 py-1 rounded-full border border-brand-gold">${q.points} امتیاز</span>
                            </div>
                            ${q.videoUrl ? `<div class="mb-4 rounded-xl overflow-hidden border border-brand-teal"><video controls class="w-full aspect-video"><source src="${q.videoUrl}" type="video/mp4"></video></div>` : ''}
                            ${q.audioUrl ? `<div class="mb-4 bg-brand-dark p-3 rounded-xl border border-brand-teal"><audio controls class="w-full h-10"><source src="${q.audioUrl}" type="audio/mpeg"></audio></div>` : ''}
                            
                            ${ans ? `
                                <div class="bg-brand-dark p-4 rounded-xl border border-gray-600">
                                    <p class="text-gray-300 text-sm mb-2">پاسخ شما:</p>
                                    ${ans.attachment ? `<img src="${ans.attachment}" class="max-w-[150px] rounded border border-gray-600 mb-2">` : ''}
                                    ${ans.text ? `<p class="text-white mb-4">${ans.text}</p>` : ''}
                                    <div class="flex items-center gap-2 text-sm">
                                        وضعیت: 
                                        ${ans.status === 'pending' ? '<span class="text-yellow-400">در انتظار بررسی</span>' : 
                                          ans.status === 'approved' ? `<span class="text-green-400">تایید شده (${ans.score} امتیاز)</span>` : 
                                          '<span class="text-red-400">رد شده</span>'}
                                    </div>
                                </div>
                            ` : `
                                ${q.answerType === 'file' ? `
                                    <div class="mb-3">
                                        <label class="block text-gray-400 text-sm mb-2">آپلود عکس یا فایل:</label>
                                        <input type="file" id="file-${q.id}" accept="image/*" class="w-full bg-brand-dark border border-brand-teal rounded-xl p-2 text-white text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-brand-teal file:text-white hover:file:bg-teal-600">
                                    </div>
                                    <textarea id="desc-${q.id}" rows="2" class="w-full bg-brand-dark border border-brand-teal rounded-xl p-4 text-white focus:border-brand-gold outline-none transition mb-3" placeholder="توضیحات (اختیاری)..."></textarea>
                                ` : `
                                    <textarea id="desc-${q.id}" rows="3" class="w-full bg-brand-dark border border-brand-teal rounded-xl p-4 text-white focus:border-brand-gold outline-none transition mb-3" placeholder="پاسخ خود را بنویسید..."></textarea>
                                `}
                                <button onclick="window.submitDescriptive('${q.id}', '${q.answerType || 'text'}')" class="bg-brand-teal hover:bg-teal-600 text-white px-6 py-2 rounded-lg font-bold transition">ارسال پاسخ</button>
                            `}
                        </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
        lucide.createIcons();
    };

    window.submitDescriptive = (qId, type) => {
        const textInput = document.getElementById(`desc-${qId}`);
        const text = textInput ? textInput.value.trim() : '';
        
        if (type === 'file') {
            const fileInput = document.getElementById(`file-${qId}`);
            if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
                return showToast('لطفاً یک فایل انتخاب کنید', 'warning');
            }
            
            const file = fileInput.files[0];
            if (file.size > 5 * 1024 * 1024) { // 5MB limit
                 return showToast('حجم فایل باید کمتر از 5 مگابایت باشد', 'error');
            }

            const reader = new FileReader();
            reader.onload = function(e) {
                const attachment = e.target.result;
                state.descriptiveAnswers.push({ id: generateId(), userId: currentUser.id, qId, text, attachment, status: 'pending', score: 0 });
                saveState();
                showToast('پاسخ و فایل شما ثبت شد', 'success');
                renderDescriptive();
            };
            reader.readAsDataURL(file);
        } else {
            if(!text) return showToast('پاسخ خالی است', 'warning');
            state.descriptiveAnswers.push({ id: generateId(), userId: currentUser.id, qId, text, status: 'pending', score: 0 });
            saveState();
            showToast('پاسخ ثبت شد', 'success');
            renderDescriptive();
        }
    };

    window.renderShop = () => {
        app.innerHTML = `
            <div class="w-full max-w-2xl fade-in pb-10">
                <div class="glass p-6 rounded-2xl">
                    <div class="flex justify-between items-center mb-6">
                        <h2 class="text-2xl font-bold text-brand-gold flex items-center gap-2"><i data-lucide="shopping-bag" class="w-6 h-6"></i> فروشگاه</h2>
                        <button onclick="window.MapsTo('dashboard')" class="bg-brand-dark border border-brand-teal px-4 py-2 rounded-lg text-sm hover:bg-brand-surface transition">بازگشت</button>
                    </div>
                    
                    <div class="bg-brand-dark/50 p-4 rounded-xl mb-6 flex justify-between items-center border border-gray-700">
                        <span class="text-gray-300">موجودی شما:</span>
                        <div class="flex gap-4">
                            <span class="text-brand-gold font-bold flex items-center gap-1">${currentUser.points} <i data-lucide="star" class="w-4 h-4"></i></span>
                            <span class="text-yellow-500 font-bold flex items-center gap-1">${currentUser.coins} <i data-lucide="coins" class="w-4 h-4"></i></span>
                            <span id="heartCountDisplay" class="text-red-500 font-bold flex items-center gap-1">
                                ${currentUser.hearts} <i data-lucide="heart" class="w-4 h-4"></i>
                            </span>
                            <span id="heartTimer" class="text-xs text-red-400 font-mono flex items-center"></span>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <!-- Heart Item -->
                        <div class="bg-brand-dark border border-brand-teal p-6 rounded-xl flex flex-col items-center text-center hover:border-brand-gold transition group relative overflow-hidden">
                            <div class="absolute inset-0 bg-gradient-to-b from-transparent to-black/40 pointer-events-none"></div>
                            <div class="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                                <i data-lucide="heart" class="w-8 h-8 text-red-500 fill-current"></i>
                            </div>
                            <h3 class="text-xl font-bold text-white mb-2">خرید قلب</h3>
                            <p class="text-gray-400 text-sm mb-4">یک فرصت دوباره برای ادامه بازی</p>
                            <div class="flex items-center gap-3 mb-4 bg-black/30 px-3 py-1 rounded-lg">
                                <span class="text-yellow-500 font-bold text-sm flex items-center gap-1">10 <i data-lucide="coins" class="w-3 h-3"></i></span>
                                <span class="text-gray-500">+</span>
                                <span class="text-brand-gold font-bold text-sm flex items-center gap-1">20 <i data-lucide="star" class="w-3 h-3"></i></span>
                            </div>
                            <button onclick="window.buyHeart()" class="w-full bg-brand-teal hover:bg-teal-600 text-white font-bold py-2 rounded-lg transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed" ${currentUser.hearts >= currentUser.maxHearts ? 'disabled' : ''}>
                                ${currentUser.hearts >= currentUser.maxHearts ? 'ظرفیت تکمیل' : 'خرید'}
                            </button>
                        </div>

                        <!-- 50/50 Power-up -->
                        <div class="bg-brand-dark border border-purple-500/50 p-6 rounded-xl flex flex-col items-center text-center hover:border-purple-500 transition group relative overflow-hidden">
                            <div class="w-16 h-16 bg-purple-500/20 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                                <i data-lucide="scissors" class="w-8 h-8 text-purple-400"></i>
                            </div>
                            <h3 class="text-xl font-bold text-white mb-2">حذف دو گزینه</h3>
                            <p class="text-gray-400 text-sm mb-4">حذف دو گزینه غلط در لیگ جمعه</p>
                            <div class="flex items-center gap-3 mb-4 bg-black/30 px-3 py-1 rounded-lg">
                                <span class="text-yellow-500 font-bold text-sm flex items-center gap-1">15 <i data-lucide="coins" class="w-3 h-3"></i></span>
                                <span class="text-gray-500">+</span>
                                <span class="text-brand-gold font-bold text-sm flex items-center gap-1">40 <i data-lucide="star" class="w-3 h-3"></i></span>
                            </div>
                            <button onclick="window.buyPowerup('fiftyFifty', 15, 40)" class="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 rounded-lg transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed" ${currentUser.inventory?.fiftyFifty > 0 ? 'disabled' : ''}>
                                ${currentUser.inventory?.fiftyFifty > 0 ? 'موجود دارید' : 'خرید'}
                            </button>
                        </div>

                        <!-- Skip Power-up -->
                        <div class="bg-brand-dark border border-blue-500/50 p-6 rounded-xl flex flex-col items-center text-center hover:border-blue-500 transition group relative overflow-hidden">
                            <div class="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                                <i data-lucide="skip-forward" class="w-8 h-8 text-blue-400"></i>
                            </div>
                            <h3 class="text-xl font-bold text-white mb-2">تغییر سوال</h3>
                            <p class="text-gray-400 text-sm mb-4">تعویض سوال جاری در لیگ جمعه</p>
                            <div class="flex items-center gap-3 mb-4 bg-black/30 px-3 py-1 rounded-lg">
                                <span class="text-yellow-500 font-bold text-sm flex items-center gap-1">10 <i data-lucide="coins" class="w-3 h-3"></i></span>
                                <span class="text-gray-500">+</span>
                                <span class="text-brand-gold font-bold text-sm flex items-center gap-1">40 <i data-lucide="star" class="w-3 h-3"></i></span>
                            </div>
                            <button onclick="window.buyPowerup('skip', 10, 40)" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded-lg transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed" ${currentUser.inventory?.skip > 0 ? 'disabled' : ''}>
                                ${currentUser.inventory?.skip > 0 ? 'موجود دارید' : 'خرید'}
                            </button>
                        </div>

                        <!-- Double Chance Power-up -->
                        <div class="bg-brand-dark border border-green-500/50 p-6 rounded-xl flex flex-col items-center text-center hover:border-green-500 transition group relative overflow-hidden">
                            <div class="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                                <i data-lucide="check-circle-2" class="w-8 h-8 text-green-400"></i>
                            </div>
                            <h3 class="text-xl font-bold text-white mb-2">انتخاب دو جواب</h3>
                            <p class="text-gray-400 text-sm mb-4">شانس انتخاب دو گزینه در لیگ جمعه</p>
                            <div class="flex items-center gap-3 mb-4 bg-black/30 px-3 py-1 rounded-lg">
                                <span class="text-yellow-500 font-bold text-sm flex items-center gap-1">20 <i data-lucide="coins" class="w-3 h-3"></i></span>
                                <span class="text-gray-500">+</span>
                                <span class="text-brand-gold font-bold text-sm flex items-center gap-1">50 <i data-lucide="star" class="w-3 h-3"></i></span>
                            </div>
                            <button onclick="window.buyPowerup('doubleChance', 20, 50)" class="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 rounded-lg transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed" ${currentUser.inventory?.doubleChance > 0 ? 'disabled' : ''}>
                                ${currentUser.inventory?.doubleChance > 0 ? 'موجود دارید' : 'خرید'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        lucide.createIcons();
    };

    window.buyHeart = () => {
        if (currentUser.hearts >= currentUser.maxHearts) return showToast('ظرفیت قلب شما تکمیل است', 'warning');
        
        const costCoins = 10;
        const costPoints = 20;

        if (currentUser.coins >= costCoins && currentUser.points >= costPoints) {
            currentUser.coins -= costCoins;
            currentUser.points -= costPoints;
            currentUser.hearts++;
            
            // If full, clear timer
            if (currentUser.hearts >= currentUser.maxHearts) {
                currentUser.lastHeartRegen = null;
            }
            // If still not full, timer continues (do nothing to lastHeartRegen)

            saveState();
            showToast('خرید با موفقیت انجام شد', 'success');
            renderShop();
            updateHeartLogic(); // Force update
        } else {
            showToast('موجودی کافی نیست', 'error');
        }
    };

    window.buyPowerup = (type, costCoins, costPoints) => {
        if (currentUser.inventory[type] > 0) return showToast('شما این آیتم را موجود دارید', 'warning');
        
        if (currentUser.coins >= costCoins && currentUser.points >= costPoints) {
            currentUser.coins -= costCoins;
            currentUser.points -= costPoints;
            currentUser.inventory[type]++;
            saveState();
            showToast('آیتم با موفقیت خریداری شد', 'success');
            renderShop();
        } else {
            showToast('موجودی کافی نیست', 'error');
        }
    };

    // --- League Logic ---
    let leagueSession = null;

    window.renderLeagueDashboard = () => {
        // Sync State with LocalStorage
        const stored = localStorage.getItem(APP_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            state.config = { ...state.config, ...parsed.config };
        }

        const status = state.config.leagueStatus || 'auto';
        const now = new Date();
        
        let isOpen = false;
        let message = '';
        let timerText = '';
        let isFuture = false;

        // Check scheduling
        const leagueDateStr = state.config.leagueDate; // YYYY-MM-DD
        const startTimeStr = state.config.leagueStartTime; // HH:MM
        const endTimeStr = state.config.leagueEndTime; // HH:MM

        if (status === 'active') {
            isOpen = true;
        } else if (status === 'locked') {
            isOpen = false;
            message = 'این بخش موقتاً توسط مدیر بسته شده است.';
        } else { // auto
            if (!leagueDateStr || !startTimeStr || !endTimeStr) {
                isOpen = false;
                message = 'زمان‌بندی لیگ تنظیم نشده است.';
            } else {
                const start = new Date(`${leagueDateStr}T${startTimeStr}`);
                const end = new Date(`${leagueDateStr}T${endTimeStr}`);
                
                if (now < start) {
                    isOpen = false;
                    isFuture = true;
                    message = `لیگ در ساعت ${startTimeStr} آغاز می‌شود.`;
                    // Simple countdown logic could go here or be updated by interval
                } else if (now >= start && now <= end) {
                    isOpen = true;
                    const diff = Math.floor((end - now) / 1000);
                    const m = Math.floor(diff / 60);
                    const s = diff % 60;
                    timerText = `زمان باقیمانده: ${m}:${s < 10 ? '0'+s : s}`;
                } else {
                    isOpen = false;
                    message = 'زمان لیگ به پایان رسیده است.';
                }
            }
        }

        // Check if user already played
        if (currentUser.lastLeaguePlayedDate === leagueDateStr && status === 'auto') {
            isOpen = false;
            message = 'شما در این لیگ شرکت کرده‌اید.';
        }
        
        app.innerHTML = `
            <div class="w-full max-w-2xl fade-in pb-10">
                <div class="glass p-6 rounded-2xl text-center">
                    <div class="flex justify-between items-center mb-6">
                        <h2 class="text-3xl font-bold text-purple-400 flex items-center gap-2 mx-auto"><i data-lucide="swords" class="w-8 h-8"></i> لیگ جمعه‌ها</h2>
                    </div>
                    
                    <div class="bg-purple-900/30 border border-purple-500/50 p-6 rounded-2xl mb-8">
                        <p class="text-gray-300 mb-4 leading-relaxed">
                            به لیگ جمعه خوش آمدید! در این چالش ۲۰ مرحله‌ای، هر پاسخ غلط باعث باخت تمام امتیازات این دور می‌شود.
                            <br>
                            شما می‌توانید بعد از هر مرحله با امتیازات خود خارج شوید.
                        </p>
                        <div class="flex justify-center gap-4 text-sm text-purple-200">
                            <span class="bg-purple-800/50 px-3 py-1 rounded-lg border border-purple-500/30">۲۰ مرحله</span>
                            <span class="bg-purple-800/50 px-3 py-1 rounded-lg border border-purple-500/30">ریسک بالا</span>
                            <span class="bg-purple-800/50 px-3 py-1 rounded-lg border border-purple-500/30">جوایز ویژه</span>
                        </div>
                    </div>

                    ${!isOpen ? `
                        <div class="bg-red-900/20 border border-red-500/50 p-4 rounded-xl mb-6">
                            <p class="text-red-400 font-bold flex items-center justify-center gap-2">
                                <i data-lucide="${isFuture ? 'clock' : 'lock'}" class="w-5 h-5"></i>
                                ${message}
                            </p>
                        </div>
                        <button onclick="window.MapsTo('dashboard')" class="bg-brand-dark border border-brand-teal px-6 py-3 rounded-xl text-white hover:bg-brand-surface transition">بازگشت</button>
                    ` : `
                        ${timerText ? `<div class="mb-4 text-yellow-400 font-mono font-bold text-lg animate-pulse">${timerText}</div>` : ''}
                        <button onclick="window.startLeague()" class="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold py-4 rounded-xl shadow-[0_0_20px_rgba(168,85,247,0.4)] hover:shadow-[0_0_30px_rgba(168,85,247,0.6)] transition transform hover:scale-105 flex items-center justify-center gap-2 text-xl">
                            <i data-lucide="play-circle" class="w-6 h-6"></i> شروع لیگ
                        </button>
                        <button onclick="window.MapsTo('dashboard')" class="mt-4 text-gray-400 hover:text-white transition text-sm">بازگشت</button>
                    `}
                </div>
            </div>
        `;
        lucide.createIcons();
    };

    window.startLeague = () => {
        // Clear normal session to avoid data mixing
        gameSession = null;

        // One-time entry rule
        if (state.config.leagueStatus === 'auto' && state.config.leagueDate) {
            currentUser.lastLeaguePlayedDate = state.config.leagueDate;
            saveState();
        }

        let questions = [];
        if (state.questions.league && state.questions.league.length > 0) {
            questions = shuffle([...state.questions.league]).slice(0, 20);
        }

        // STRICT: No fallback to normal questions
        if (questions.length < 20) {
             showToast('سوالات لیگ کافی نیست (حداقل ۲۰ سوال)', 'error');
             return;
        }

        questions = questions.map(q => ({
            ...q,
            options: shuffle([...q.options])
        }));

        leagueSession = {
            currentLevel: 1,
            questions: questions,
            accumulatedPoints: 0,
            accumulatedCoins: 0,
            usedPowerups: [], // 'fiftyFifty', 'skip', 'doubleChance'
            isDoubleChanceActive: false,
            removedOptions: []
        };

        renderLeagueGame();
    };

    function getLeagueRewards(level) {
        if (level <= 5) return { points: 100, coins: 2 };
        if (level <= 10) return { points: 200, coins: 3 };
        if (level <= 15) return { points: 300, coins: 4 };
        if (level <= 17) return { points: 400, coins: 5 };
        if (level === 18) return { points: 600, coins: 7 };
        if (level === 19) return { points: 800, coins: 9 };
        return { points: 1000, coins: 12 }; // Level 20
    }

    function renderLeagueGame() {
        const qIndex = leagueSession.currentLevel - 1;
        if (qIndex >= leagueSession.questions.length) {
            // Finished all available questions (or won)
            return leagueSafeExit(true);
        }
        
        const q = leagueSession.questions[qIndex];
        const rewards = getLeagueRewards(leagueSession.currentLevel);

        // Visual Intensity
        let intensityClass = "border-purple-500/30 shadow-purple-500/10";
        if (leagueSession.currentLevel > 10) intensityClass = "border-purple-500/60 shadow-purple-500/30";
        if (leagueSession.currentLevel > 15) intensityClass = "border-red-500/60 shadow-red-500/30 animate-pulse-slow";

        app.innerHTML = `
            <div class="w-full max-w-2xl fade-in">
                <div class="glass p-6 rounded-3xl relative overflow-hidden border-2 ${intensityClass}">
                    <!-- Header -->
                    <div class="flex justify-between items-center mb-6">
                        <div class="flex flex-col">
                            <span class="text-purple-400 font-bold text-sm">مرحله ${leagueSession.currentLevel} / 20</span>
                            <span class="text-xs text-gray-400">جایزه: ${rewards.points} امتیاز + ${rewards.coins} سکه</span>
                        </div>
                        <div class="flex items-center gap-4">
                            <div class="bg-brand-dark/60 px-4 py-2 rounded-xl border border-brand-gold/30 flex gap-3">
                                <span class="text-brand-gold font-bold text-sm flex items-center gap-1">${leagueSession.accumulatedPoints} <i data-lucide="star" class="w-3 h-3"></i></span>
                                <span class="text-yellow-500 font-bold text-sm flex items-center gap-1">${leagueSession.accumulatedCoins} <i data-lucide="coins" class="w-3 h-3"></i></span>
                            </div>
                            <div class="bg-brand-dark/60 px-4 py-2 rounded-xl border border-red-500/30 flex items-center gap-2">
                                <i data-lucide="clock" class="w-4 h-4 text-red-500"></i>
                                <span id="leagueGameTimer" class="text-red-400 font-mono font-bold text-lg">30</span>
                            </div>
                        </div>
                    </div>

                    <!-- Question -->
                    <h3 class="text-xl md:text-2xl font-bold text-white mb-8 leading-relaxed text-center min-h-[100px] flex items-center justify-center">${q.text}</h3>
                    
                    <!-- Options -->
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8" id="leagueOptions">
                        ${q.options.map((opt, idx) => {
                            const isRemoved = leagueSession.removedOptions && leagueSession.removedOptions.includes(idx);
                            return `
                            <button onclick="window.handleLeagueAnswer(${idx})" 
                                    class="bg-brand-dark hover:bg-brand-surface border border-brand-teal text-white p-4 rounded-xl font-bold transition transform hover:scale-105 text-center relative ${isRemoved ? 'opacity-20 cursor-not-allowed' : ''}" 
                                    id="opt-${idx}"
                                    ${isRemoved ? 'disabled' : ''}>
                                ${isRemoved ? '' : opt.text}
                            </button>
                        `}).join('')}
                    </div>

                    <!-- Powerups -->
                    <div class="flex justify-center gap-4 border-t border-gray-700 pt-6">
                        <button onclick="window.usePowerup('fiftyFifty')" class="flex flex-col items-center gap-1 text-xs text-gray-400 hover:text-purple-400 disabled:opacity-30 disabled:cursor-not-allowed transition" ${leagueSession.usedPowerups.includes('fiftyFifty') || currentUser.inventory.fiftyFifty <= 0 ? 'disabled' : ''}>
                            <div class="w-10 h-10 rounded-full bg-purple-900/50 border border-purple-500 flex items-center justify-center">
                                <i data-lucide="scissors" class="w-5 h-5"></i>
                            </div>
                            <span>50/50</span>
                            <span class="text-[10px] bg-gray-800 px-1 rounded">${currentUser.inventory.fiftyFifty}</span>
                        </button>

                        <button onclick="window.usePowerup('skip')" class="flex flex-col items-center gap-1 text-xs text-gray-400 hover:text-blue-400 disabled:opacity-30 disabled:cursor-not-allowed transition" ${leagueSession.usedPowerups.includes('skip') || currentUser.inventory.skip <= 0 ? 'disabled' : ''}>
                            <div class="w-10 h-10 rounded-full bg-blue-900/50 border border-blue-500 flex items-center justify-center">
                                <i data-lucide="skip-forward" class="w-5 h-5"></i>
                            </div>
                            <span>تغییر سوال</span>
                            <span class="text-[10px] bg-gray-800 px-1 rounded">${currentUser.inventory.skip}</span>
                        </button>

                        <button onclick="window.usePowerup('doubleChance')" class="flex flex-col items-center gap-1 text-xs text-gray-400 hover:text-green-400 disabled:opacity-30 disabled:cursor-not-allowed transition" ${leagueSession.usedPowerups.includes('doubleChance') || currentUser.inventory.doubleChance <= 0 ? 'disabled' : ''}>
                            <div class="w-10 h-10 rounded-full bg-green-900/50 border border-green-500 flex items-center justify-center">
                                <i data-lucide="check-circle-2" class="w-5 h-5"></i>
                            </div>
                            <span>دو شانس</span>
                            <span class="text-[10px] bg-gray-800 px-1 rounded">${currentUser.inventory.doubleChance}</span>
                        </button>
                    </div>
                </div>
            </div>
        `;
        lucide.createIcons();
        startLeagueTimer();
    }

    function startLeagueTimer() {
        if (leagueSession.timer) clearInterval(leagueSession.timer);
        const q = leagueSession.questions[leagueSession.currentLevel - 1];
        let timeLeft = q.timeLimit || 30;
        const timerEl = document.getElementById('leagueGameTimer');
        if (timerEl) timerEl.innerText = timeLeft;
        
        leagueSession.timer = setInterval(() => {
            // Check global league end time
            if (state.config.leagueStatus === 'auto' && state.config.leagueDate && state.config.leagueEndTime) {
                const now = new Date();
                const end = new Date(`${state.config.leagueDate}T${state.config.leagueEndTime}`);
                if (now > end) {
                    clearInterval(leagueSession.timer);
                    showToast('زمان لیگ به پایان رسید!', 'error');
                    leagueSafeExit(false); // Auto-exit with current points
                    return;
                }
            }

            timeLeft--;
            if (timerEl) timerEl.innerText = timeLeft;
            
            if (timeLeft <= 0) {
                clearInterval(leagueSession.timer);
                const allBtns = document.querySelectorAll('#leagueOptions button');
                allBtns.forEach(b => {
                    b.disabled = true;
                    b.classList.add('opacity-50');
                });
                leagueCrash();
            }
        }, 1000);
    }

    window.handleLeagueAnswer = (idx) => {
        const q = leagueSession.questions[leagueSession.currentLevel - 1];
        const isCorrect = q.options[idx].isCorrect;
        const btn = document.getElementById(`opt-${idx}`);

        // Clear timer immediately
        if (leagueSession.timer) clearInterval(leagueSession.timer);

        // Disable all buttons temporarily
        const allBtns = document.querySelectorAll('#leagueOptions button');
        // Don't disable yet if double chance might be used? No, disable to show feedback first.

        if (isCorrect) {
            btn.classList.remove('bg-brand-dark', 'border-brand-teal');
            btn.classList.add('bg-green-600', 'border-green-500');
            
            // Success
            const rewards = getLeagueRewards(leagueSession.currentLevel);
            leagueSession.accumulatedPoints += rewards.points;
            leagueSession.accumulatedCoins += rewards.coins;
            leagueSession.isDoubleChanceActive = false; // Reset flag

            setTimeout(() => {
                showLeagueContinueModal();
            }, 1000);

        } else {
            btn.classList.remove('bg-brand-dark', 'border-brand-teal');
            btn.classList.add('bg-red-600', 'border-red-500', 'wrong-anim');

            if (leagueSession.isDoubleChanceActive) {
                leagueSession.isDoubleChanceActive = false;
                showToast('شانس دوم فعال شد! یک گزینه دیگر انتخاب کنید.', 'info');
                // Re-enable other buttons
                // Ideally, disable just this one.
                btn.disabled = true;
                btn.style.opacity = '0.5';
                return;
            }

            // Game Over
            setTimeout(() => {
                leagueCrash();
            }, 1000);
        }
    };

    function showLeagueContinueModal() {
        if (leagueSession.currentLevel >= 20) {
            leagueSafeExit(true);
            return;
        }

        app.innerHTML = `
            <div class="glass p-8 rounded-3xl text-center fade-in max-w-md w-full border-2 border-brand-gold shadow-[0_0_50px_rgba(212,175,55,0.3)]">
                <h2 class="text-2xl font-bold text-white mb-6">مرحله ${leagueSession.currentLevel} تمام شد!</h2>
                
                <div class="bg-brand-dark/50 p-4 rounded-xl mb-8 border border-gray-700">
                    <p class="text-gray-400 text-sm mb-2">مجموع جوایز تا این لحظه</p>
                    <div class="flex justify-center gap-6 text-xl">
                        <span class="text-brand-gold font-bold flex items-center gap-2">${leagueSession.accumulatedPoints} <i data-lucide="star" class="w-5 h-5"></i></span>
                        <span class="text-yellow-500 font-bold flex items-center gap-2">${leagueSession.accumulatedCoins} <i data-lucide="coins" class="w-5 h-5"></i></span>
                    </div>
                </div>

                <div class="space-y-3">
                    <button onclick="window.nextLeagueLevel()" class="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold py-4 rounded-xl shadow-lg transition transform hover:scale-105">
                        ادامه به مرحله ${leagueSession.currentLevel + 1} (ریسک)
                    </button>
                    <button onclick="window.leagueSafeExit()" class="w-full bg-brand-dark border border-green-500 text-green-400 hover:bg-green-900/20 font-bold py-3 rounded-xl transition">
                        خروج امن و دریافت جوایز
                    </button>
                </div>
            </div>
        `;
        lucide.createIcons();
    }

    window.nextLeagueLevel = () => {
        leagueSession.currentLevel++;
        leagueSession.removedOptions = [];
        renderLeagueGame();
    };

    window.leagueSafeExit = (wonAll = false) => {
        currentUser.points += leagueSession.accumulatedPoints;
        currentUser.coins += leagueSession.accumulatedCoins;
        saveState();

        app.innerHTML = `
            <div class="glass p-8 rounded-3xl text-center fade-in max-w-md w-full">
                <i data-lucide="${wonAll ? 'trophy' : 'check-circle'}" class="w-20 h-20 ${wonAll ? 'text-brand-gold' : 'text-green-500'} mx-auto mb-4"></i>
                <h2 class="text-3xl font-bold text-white mb-2">${wonAll ? 'قهرمان لیگ!' : 'خروج موفق'}</h2>
                <p class="text-gray-300 mb-6">جوایز به حساب شما واریز شد.</p>
                
                <div class="flex justify-center gap-6 text-xl mb-8">
                    <span class="text-brand-gold font-bold flex items-center gap-2">+${leagueSession.accumulatedPoints} <i data-lucide="star" class="w-5 h-5"></i></span>
                    <span class="text-yellow-500 font-bold flex items-center gap-2">+${leagueSession.accumulatedCoins} <i data-lucide="coins" class="w-5 h-5"></i></span>
                </div>

                <button onclick="window.MapsTo('dashboard')" class="w-full bg-brand-dark border border-brand-teal hover:bg-brand-surface text-white font-bold py-3 rounded-lg transition">بازگشت به داشبورد</button>
            </div>
        `;
        lucide.createIcons();
        leagueSession = null;
    };

    function leagueCrash() {
        app.innerHTML = `
            <div class="glass p-8 rounded-3xl text-center fade-in max-w-md w-full border-2 border-red-600 shadow-[0_0_50px_rgba(220,38,38,0.4)]">
                <i data-lucide="alert-triangle" class="w-20 h-20 text-red-500 mx-auto mb-4 animate-bounce"></i>
                <h2 class="text-3xl font-bold text-white mb-2">باختید!</h2>
                <p class="text-red-300 mb-6">تمام جوایز این دور از دست رفت.</p>
                
                <div class="bg-red-900/20 p-4 rounded-xl mb-8 border border-red-500/30 opacity-50 grayscale">
                    <div class="flex justify-center gap-6 text-xl">
                        <span class="text-gray-500 font-bold flex items-center gap-2 line-through">${leagueSession.accumulatedPoints} <i data-lucide="star" class="w-5 h-5"></i></span>
                        <span class="text-gray-500 font-bold flex items-center gap-2 line-through">${leagueSession.accumulatedCoins} <i data-lucide="coins" class="w-5 h-5"></i></span>
                    </div>
                </div>

                <button onclick="window.MapsTo('dashboard')" class="w-full bg-brand-dark border border-gray-600 hover:bg-brand-surface text-white font-bold py-3 rounded-lg transition">بازگشت به داشبورد</button>
            </div>
        `;
        lucide.createIcons();
        leagueSession = null;
    }

    window.usePowerup = (type) => {
        if (currentUser.inventory[type] <= 0 || leagueSession.usedPowerups.includes(type)) return;

        currentUser.inventory[type]--;
        leagueSession.usedPowerups.push(type);
        saveState();

        if (type === 'fiftyFifty') {
            const q = leagueSession.questions[leagueSession.currentLevel - 1];
            const wrongIndices = q.options.map((o, i) => !o.isCorrect ? i : -1).filter(i => i !== -1);
            const toRemove = shuffle(wrongIndices).slice(0, 2);
            leagueSession.removedOptions = toRemove;
            showToast('دو گزینه حذف شد', 'info');
        } else if (type === 'skip') {
            // Replace current question logic
            const pool = state.questions.hard; // Use hard for skip replacement
            const newQ = shuffle(pool)[0];
            leagueSession.questions[leagueSession.currentLevel - 1] = {
                ...newQ,
                options: shuffle([...newQ.options])
            };
            leagueSession.removedOptions = []; // Reset removed options if skipped
            showToast('سوال تغییر کرد', 'info');
        } else if (type === 'doubleChance') {
            leagueSession.isDoubleChanceActive = true;
            showToast('شانس دو برابر فعال شد', 'info');
        }

        renderLeagueGame(); // Re-render to update buttons state
    };

    // --- Admin Dashboard ---
    window.renderAdminDashboard = () => {
        const isSuper = currentUser.role === 'superadmin';
        
        app.innerHTML = `
            <div class="w-full max-w-6xl fade-in pb-10">
                <div class="glass p-4 rounded-xl mb-6 flex justify-between items-center">
                    <h1 class="text-xl font-bold text-brand-gold">پنل مدیریت ${isSuper ? '(کل)' : '(داور)'}</h1>
                    <button onclick="window.logout()" class="bg-red-500/20 text-red-300 px-4 py-2 rounded-lg text-sm">خروج</button>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div class="glass p-4 rounded-xl space-y-2 h-fit">
                        ${isSuper ? `
                            <button onclick="window.setAdminTab('questions')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='questions'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">سوالات بازی</button>
                            <button onclick="window.setAdminTab('league_q')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='league_q'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">سوالات لیگ</button>
                            <button onclick="window.setAdminTab('desc_q')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='desc_q'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">سوالات تشریحی</button>
                            <button onclick="window.setAdminTab('users')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='users'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">کاربران</button>
                            <button onclick="window.setAdminTab('content')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='content'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">مدیریت محتوا</button>
                            <button onclick="window.setAdminTab('settings')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='settings'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">تنظیمات</button>
                            <button onclick="window.setAdminTab('support')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='support'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">پشتیبانی</button>
                        ` : ''}
                        <button onclick="window.setAdminTab('desc_ans')" class="w-full text-right px-4 py-3 rounded-lg ${adminTab==='desc_ans'?'bg-brand-teal text-white':'text-gray-400 hover:bg-brand-dark'} transition">بررسی تشریحی</button>
                    </div>
                    <div class="md:col-span-3 glass p-6 rounded-xl min-h-[500px]" id="adminContent"></div>
                </div>
            </div>
        `;
        if(!isSuper && adminTab !== 'desc_ans') adminTab = 'desc_ans';
        renderAdminContent();
    };

    window.setAdminTab = (tab) => { adminTab = tab; renderAdminDashboard(); };

    function renderAdminContent() {
        const container = document.getElementById('adminContent');
        if (adminTab === 'questions' || adminTab === 'league_q') {
            const isLeague = adminTab === 'league_q';
            const title = isLeague ? 'مدیریت سوالات لیگ جمعه' : 'مدیریت سوالات بازی (تستی)';
            const categories = isLeague ? ['league'] : ['easy', 'medium', 'hard'];
            
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">${title}</h2>
                <div class="bg-brand-dark p-4 rounded-xl border border-gray-600 mb-6">
                    <div class="grid grid-cols-2 gap-4 mb-4">
                        ${!isLeague ? `<select id="aqDiff" class="bg-brand-surface border border-brand-teal rounded p-2 text-white"><option value="easy">آسان</option><option value="medium">متوسط</option><option value="hard">سخت</option></select>` : ''}
                        <input type="text" id="aqText" placeholder="متن سوال" class="bg-brand-surface border border-brand-teal rounded p-2 text-white ${isLeague ? 'col-span-2' : ''}">
                        <input type="text" id="aqVid" placeholder="لینک ویدیو (اختیاری)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="text" id="aqAud" placeholder="لینک صوت (اختیاری)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="number" id="aqTime" placeholder="زمان پاسخ (ثانیه) - پیش‌فرض: ${isLeague?30:10}" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="number" id="aqPoints" placeholder="امتیاز سوال (پیش‌فرض: 10)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="number" id="aqCoins" placeholder="سکه پاداش (پیش‌فرض: 5)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    </div>
                    <div class="grid grid-cols-2 gap-4 mb-4">
                        <input type="text" id="aqO1" placeholder="گزینه صحیح" class="bg-green-900/50 border border-green-500 rounded p-2 text-white">
                        <input type="text" id="aqO2" placeholder="گزینه غلط 1" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="text" id="aqO3" placeholder="گزینه غلط 2" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="text" id="aqO4" placeholder="گزینه غلط 3" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    </div>
                    <button onclick="window.addGameQ('${isLeague ? 'league' : ''}')" class="bg-brand-teal text-white px-4 py-2 rounded font-bold">افزودن سوال</button>
                </div>
                <div class="space-y-4">
                    ${categories.map(diff => `
                        <h3 class="font-bold text-brand-gold mt-4">${isLeague ? 'سوالات لیگ' : `سطح ${diff}`} (${state.questions[diff].length} سوال)</h3>
                        ${state.questions[diff].map(q => `
                            <div class="bg-brand-dark p-3 rounded border border-gray-700 flex justify-between items-center">
                                <div class="flex flex-col">
                                    <span class="text-sm">${q.text}</span>
                                    <span class="text-xs text-gray-400">
                                        ${q.timeLimit ? `زمان: ${q.timeLimit}s | ` : ''}
                                        امتیاز: ${q.points || 10} | سکه: ${q.coins || 5}
                                    </span>
                                </div>
                                <button onclick="window.delGameQ('${diff}', '${q.id}')" class="text-red-400"><i data-lucide="trash" class="w-4 h-4"></i></button>
                            </div>
                        `).join('')}
                    `).join('')}
                </div>
            `;
        } else if (adminTab === 'desc_q') {
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">سوالات تشریحی</h2>
                <div class="bg-brand-dark p-4 rounded-xl border border-gray-600 mb-6 grid grid-cols-2 gap-4">
                    <select id="dqDay" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <option value="saturday">شنبه</option>
                        <option value="monday">دوشنبه</option>
                        <option value="wednesday">چهارشنبه</option>
                    </select>
                    <select id="dqCategory" class="bg-brand-surface border border-brand-teal rounded p-2 text-white" onchange="window.toggleDescInputs()">
                        <option value="both">همه (کودکان و بزرگسالان)</option>
                        <option value="kids">فقط کودکان</option>
                        <option value="others">فقط بزرگسالان</option>
                    </select>
                    
                    <!-- Answer Type Selector -->
                    <select id="dqAnswerType" class="col-span-2 bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <option value="text">فقط متن (Text Only)</option>
                        <option value="file">آپلود فایل / عکس (File/Image Upload)</option>
                    </select>

                    <input type="text" id="dqText" placeholder="متن سوال" class="col-span-2 bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    
                    <!-- Reward Inputs -->
                    <div id="dqRewardContainer" class="col-span-2 grid grid-cols-2 gap-4">
                        <input type="number" id="dqPts" placeholder="امتیاز (بزرگسالان)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                        <input type="number" id="dqStars" placeholder="تعداد ستاره پاداش (کودکان)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white hidden">
                    </div>

                    <input type="text" id="dqVid" placeholder="لینک ویدیو (اختیاری)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    <input type="text" id="dqAud" placeholder="لینک صوت (اختیاری)" class="bg-brand-surface border border-brand-teal rounded p-2 text-white">
                    <button onclick="window.addDescQ()" class="col-span-2 bg-brand-teal text-white px-4 py-2 rounded font-bold">افزودن</button>
                </div>
                <div class="space-y-2">
                    ${state.descriptiveQuestions.map(q => {
                        const dayLabel = {saturday:'شنبه', monday:'دوشنبه', wednesday:'چهارشنبه'}[q.day || 'saturday'];
                        const catLabel = {kids:'کودک', others:'بزرگسال', both:'همه'}[q.category || 'both'];
                        const rewardLabel = q.category === 'kids' ? `${q.points} ستاره` : `${q.points} امتیاز`;
                        const typeLabel = q.answerType === 'file' ? '<span class="text-blue-400 text-xs border border-blue-400 px-1 rounded ml-1">فایل</span>' : '';
                        return `
                        <div class="bg-brand-dark p-3 rounded border border-gray-700 flex justify-between items-center">
                            <div class="flex flex-col">
                                <span>${q.text} ${typeLabel} (${rewardLabel})</span>
                                <div class="flex gap-2 mt-1">
                                    <span class="text-xs text-brand-gold bg-brand-dark/50 px-2 py-0.5 rounded border border-brand-gold/30">${dayLabel}</span>
                                    <span class="text-xs text-brand-teal bg-brand-dark/50 px-2 py-0.5 rounded border border-brand-teal/30">${catLabel}</span>
                                </div>
                            </div>
                            <button onclick="window.delDescQ('${q.id}')" class="text-red-400"><i data-lucide="trash" class="w-4 h-4"></i></button>
                        </div>
                    `;}).join('')}
                </div>
            `;
            // Initialize visibility
            setTimeout(window.toggleDescInputs, 0);
        } else if (adminTab === 'desc_ans') {
            const pending = state.descriptiveAnswers.filter(a => a.status === 'pending');
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">بررسی پاسخ‌های تشریحی (${pending.length})</h2>
                <div class="space-y-4">
                    ${pending.map(a => {
                        const u = state.users.find(x=>x.id===a.userId);
                        const q = state.descriptiveQuestions.find(x=>x.id===a.qId);
                        if(!u || !q) return '';
                        
                        let contentDisplay = '';
                        if (a.attachment) {
                            contentDisplay = `
                                <div class="mb-4">
                                    <p class="text-xs text-gray-400 mb-1">فایل آپلود شده:</p>
                                    <img src="${a.attachment}" class="max-w-[200px] max-h-[200px] rounded border border-gray-600 cursor-pointer hover:scale-105 transition" onclick="window.open('${a.attachment}')" alt="User Upload">
                                    <br>
                                    <a href="${a.attachment}" download="upload-${u.nationalId}.png" class="text-blue-400 text-xs hover:underline mt-1 inline-block">دانلود فایل</a>
                                </div>
                            `;
                        }
                        if (a.text) {
                            contentDisplay += `<p class="text-white bg-brand-surface p-3 rounded mb-4">${a.text}</p>`;
                        }

                        return `
                        <div class="bg-brand-dark p-4 rounded-xl border border-gray-600">
                            <p class="text-xs text-brand-gold mb-1">${u.firstName} ${u.lastName}</p>
                            <p class="text-sm text-gray-300 mb-2">سوال: ${q.text}</p>
                            ${contentDisplay}
                            <div class="flex gap-2 items-center">
                                <input type="number" id="score-${a.id}" placeholder="نمره (حداکثر ${q.points})" max="${q.points}" class="bg-brand-surface border border-brand-teal rounded p-2 text-white w-32 text-sm">
                                <button onclick="window.gradeDesc('${a.id}', true)" class="bg-green-600 text-white px-4 py-2 rounded text-sm">تایید</button>
                                <button onclick="window.gradeDesc('${a.id}', false)" class="bg-red-600 text-white px-4 py-2 rounded text-sm">رد</button>
                            </div>
                        </div>
                    `}).join('')}
                </div>
            `;
        } else if (adminTab === 'users') {
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">مدیریت کاربران</h2>
                <div class="overflow-x-auto">
                    <table class="w-full text-sm text-right">
                        <thead class="bg-brand-dark text-brand-gold">
                            <tr>
                                <th class="p-2">نام</th>
                                <th class="p-2">کد ملی</th>
                                <th class="p-2 hide-on-mobile">تلفن</th>
                                <th class="p-2">رده سنی</th>
                                <th class="p-2 hide-on-mobile">رمز عبور</th>
                                <th class="p-2">امتیاز</th>
                                <th class="p-2">عملیات</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-gray-700">
                            ${state.users.map(u => `
                                <tr>
                                    <td class="p-2">${u.firstName} ${u.lastName}</td>
                                    <td class="p-2">${u.nationalId}</td>
                                    <td class="p-2 hide-on-mobile">${u.phone}</td>
                                    <td class="p-2">
                                        ${u.ageCategory === 'kids' 
                                            ? '<span class="bg-brand-teal text-white px-2 py-0.5 rounded-full text-xs">کودک</span>' 
                                            : '<span class="bg-gray-700 text-gray-300 px-2 py-0.5 rounded-full text-xs">بزرگسال</span>'}
                                    </td>
                                    <td class="p-2 font-mono hide-on-mobile">${u.password}</td>
                                    <td class="p-2">${u.points}</td>
                                    <td class="p-2">
                                        <button onclick="window.resetUserPass('${u.id}')" class="bg-brand-teal text-white px-2 py-1 rounded text-xs">تغییر رمز</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        } else if (adminTab === 'content') {
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">مدیریت محتوا (راهنماها)</h2>
                <div class="space-y-6">
                    <div class="bg-brand-dark p-4 rounded-xl border border-gray-600">
                        <h3 class="text-brand-gold font-bold mb-2">راهنمای بازی (مراحل)</h3>
                        <textarea id="content-quiz" rows="4" class="w-full bg-brand-surface border border-brand-teal rounded p-2 text-white">${state.content.quiz}</textarea>
                    </div>
                    <div class="bg-brand-dark p-4 rounded-xl border border-gray-600">
                        <h3 class="text-brand-gold font-bold mb-2">راهنمای لیگ جمعه</h3>
                        <textarea id="content-league" rows="4" class="w-full bg-brand-surface border border-brand-teal rounded p-2 text-white">${state.content.league}</textarea>
                    </div>
                    <div class="bg-brand-dark p-4 rounded-xl border border-gray-600">
                        <h3 class="text-brand-gold font-bold mb-2">راهنمای سوالات تشریحی</h3>
                        <textarea id="content-descriptive" rows="4" class="w-full bg-brand-surface border border-brand-teal rounded p-2 text-white">${state.content.descriptive}</textarea>
                    </div>
                    <button onclick="window.saveContent()" class="bg-brand-teal text-white px-6 py-2 rounded font-bold w-full">ذخیره تغییرات</button>
                </div>
            `;
        } else if (adminTab === 'settings') {
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">تنظیمات سیستم</h2>
                <div class="space-y-6">
                    <div class="bg-brand-dark p-4 rounded-xl border border-gray-600">
                        <h3 class="text-brand-gold font-bold mb-4">دسترسی سوالات تشریحی</h3>
                        <div class="flex gap-4">
                            ${['saturday', 'monday', 'wednesday'].map(day => {
                                const label = {saturday:'شنبه', monday:'دوشنبه', wednesday:'چهارشنبه'}[day];
                                const isActive = state.config.descriptiveDays[day];
                                return `
                                    <button onclick="window.toggleDescDay('${day}')" class="px-4 py-2 rounded-lg border transition ${isActive ? 'bg-green-600 border-green-500 text-white' : 'bg-red-600/20 border-red-500 text-red-400'}">
                                        ${label}: ${isActive ? 'باز' : 'بسته'}
                                    </button>
                                `;
                            }).join('')}
                        </div>
                    </div>
                    <div class="bg-brand-dark p-4 rounded-xl border border-gray-600">
                        <h3 class="text-brand-gold font-bold mb-4">وضعیت لیگ جمعه</h3>
                        <div class="flex flex-col gap-4">
                            <div class="flex items-center gap-4">
                                <span class="text-white">وضعیت فعلی: ${
                                    state.config.leagueStatus === 'active' ? 'همیشه فعال (تست)' : 
                                    state.config.leagueStatus === 'locked' ? 'همیشه بسته (قفل)' : 
                                    'خودکار (طبق زمان‌بندی)'
                                }</span>
                                <button onclick="window.cycleLeagueStatus()" class="px-4 py-2 rounded-lg border transition ${
                                    state.config.leagueStatus === 'active' ? 'bg-purple-600 border-purple-500 text-white' : 
                                    state.config.leagueStatus === 'locked' ? 'bg-red-600 border-red-500 text-white' :
                                    'bg-brand-surface border-gray-600 text-gray-400'
                                }">
                                    تغییر وضعیت
                                </button>
                            </div>
                            
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-gray-700 pt-4">
                                <div>
                                    <label class="block text-gray-400 text-xs mb-1">تاریخ لیگ (YYYY-MM-DD)</label>
                                    <input type="date" id="leagueDate" value="${state.config.leagueDate}" class="w-full bg-brand-surface border border-brand-teal rounded p-2 text-white">
                                </div>
                                <div>
                                    <label class="block text-gray-400 text-xs mb-1">ساعت شروع</label>
                                    <input type="time" id="leagueStart" value="${state.config.leagueStartTime}" class="w-full bg-brand-surface border border-brand-teal rounded p-2 text-white">
                                </div>
                                <div>
                                    <label class="block text-gray-400 text-xs mb-1">ساعت پایان</label>
                                    <input type="time" id="leagueEnd" value="${state.config.leagueEndTime}" class="w-full bg-brand-surface border border-brand-teal rounded p-2 text-white">
                                </div>
                            </div>
                            <button onclick="window.saveLeagueSchedule()" class="bg-brand-teal text-white px-4 py-2 rounded font-bold self-end">ذخیره زمان‌بندی</button>
                        </div>
                    </div>
                </div>
            `;
        } else if (adminTab === 'support') {
            container.innerHTML = `
                <h2 class="text-xl font-bold mb-4 text-white">پشتیبانی (${state.supportMessages.length})</h2>
                <div class="space-y-4">
                    ${state.supportMessages.length === 0 ? '<p class="text-gray-400">پیامی وجود ندارد.</p>' : state.supportMessages.map(msg => {
                        const u = state.users.find(x => x.id === msg.userId);
                        return `
                            <div class="bg-brand-dark p-4 rounded-xl border border-gray-600">
                                <div class="flex justify-between mb-2">
                                    <span class="text-brand-gold font-bold">${u ? u.firstName + ' ' + u.lastName : 'کاربر ناشناس'}</span>
                                    <span class="text-xs text-gray-400">${new Date(msg.date).toLocaleString('fa-IR')}</span>
                                </div>
                                <p class="text-white mb-4 bg-brand-surface p-3 rounded">${msg.text}</p>
                                ${msg.reply ? `
                                    <div class="bg-green-900/20 border border-green-500/30 p-3 rounded mb-2">
                                        <span class="text-xs text-green-400 block mb-1">پاسخ شما:</span>
                                        <p class="text-gray-300 text-sm">${msg.reply}</p>
                                    </div>
                                ` : `
                                    <div class="flex gap-2">
                                        <input type="text" id="reply-${msg.id}" placeholder="پاسخ شما..." class="flex-1 bg-brand-surface border border-brand-teal rounded p-2 text-white text-sm">
                                        <button onclick="window.sendSupportReply('${msg.id}')" class="bg-brand-teal text-white px-4 py-2 rounded text-sm">ارسال</button>
                                    </div>
                                `}
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }
        lucide.createIcons();
    }

    window.toggleDescInputs = () => {
        const cat = document.getElementById('dqCategory').value;
        const ptsInput = document.getElementById('dqPts');
        const starsInput = document.getElementById('dqStars');
        
        if (cat === 'kids') {
            ptsInput.classList.add('hidden');
            starsInput.classList.remove('hidden');
        } else {
            ptsInput.classList.remove('hidden');
            starsInput.classList.add('hidden');
        }
    };

    window.addGameQ = (forcedDiff) => {
        const diff = forcedDiff || document.getElementById('aqDiff').value;
        const text = document.getElementById('aqText').value.trim();
        const vid = document.getElementById('aqVid').value.trim();
        const aud = document.getElementById('aqAud').value.trim();
        const timeLimit = parseInt(document.getElementById('aqTime').value);
        const points = parseInt(document.getElementById('aqPoints').value) || 10;
        const coins = parseInt(document.getElementById('aqCoins').value) || 5;
        
        const o1 = document.getElementById('aqO1').value.trim();
        const o2 = document.getElementById('aqO2').value.trim();
        const o3 = document.getElementById('aqO3').value.trim();
        const o4 = document.getElementById('aqO4').value.trim();
        if(!text || !o1 || !o2 || !o3 || !o4) return showToast('اطلاعات ناقص است', 'error');
        
        const q = { 
            id: generateId(), 
            text, 
            videoUrl: vid, 
            audioUrl: aud, 
            points,
            coins,
            options: [{text:o1, isCorrect:true}, {text:o2, isCorrect:false}, {text:o3, isCorrect:false}, {text:o4, isCorrect:false}] 
        };
        if (!isNaN(timeLimit) && timeLimit > 0) q.timeLimit = timeLimit;

        state.questions[diff].push(q);
        saveState(); renderAdminDashboard();
    };
    window.delGameQ = (diff, id) => { state.questions[diff] = state.questions[diff].filter(q=>q.id!==id); saveState(); renderAdminDashboard(); };
    window.addDescQ = () => {
        const day = document.getElementById('dqDay').value;
        const category = document.getElementById('dqCategory').value;
        const answerType = document.getElementById('dqAnswerType').value;
        const text = document.getElementById('dqText').value.trim();
        
        let pts = 0;
        if (category === 'kids') {
            pts = parseInt(document.getElementById('dqStars').value) || 1;
        } else {
            pts = parseInt(document.getElementById('dqPts').value) || 10;
        }

        const vid = document.getElementById('dqVid').value.trim();
        const aud = document.getElementById('dqAud').value.trim();
        if(!text) return showToast('اطلاعات ناقص است', 'error');
        
        state.descriptiveQuestions.push({ id: generateId(), day, category, answerType, text, points: pts, videoUrl: vid, audioUrl: aud });
        saveState(); renderAdminDashboard();
    };
    window.delDescQ = (id) => { state.descriptiveQuestions = state.descriptiveQuestions.filter(q=>q.id!==id); saveState(); renderAdminDashboard(); };
    window.gradeDesc = (id, isApprove) => {
        const ans = state.descriptiveAnswers.find(a=>a.id===id);
        const q = state.descriptiveQuestions.find(x=>x.id===ans.qId);
        const u = state.users.find(x=>x.id===ans.userId);
        if(isApprove) {
            const score = parseInt(document.getElementById(`score-${id}`).value);
            if(isNaN(score) || score < 0 || score > q.points) return showToast('نمره نامعتبر', 'error');
            ans.status = 'approved'; ans.score = score; u.points += score;
        } else {
            ans.status = 'rejected';
        }
        saveState(); renderAdminDashboard();
    };

    window.resetUserPass = (uid) => {
        const newPass = prompt('رمز عبور جدید را وارد کنید:');
        if (newPass) {
            const u = state.users.find(x => x.id === uid);
            if (u) {
                u.password = newPass;
                saveState();
                renderAdminDashboard();
                showToast('رمز عبور تغییر کرد', 'success');
            }
        }
    };
    window.saveContent = () => {
        state.content.quiz = document.getElementById('content-quiz').value;
        state.content.league = document.getElementById('content-league').value;
        state.content.descriptive = document.getElementById('content-descriptive').value;
        saveState();
        showToast('محتوا ذخیره شد', 'success');
    };
    window.toggleDescDay = (day) => {
        state.config.descriptiveDays[day] = !state.config.descriptiveDays[day];
        saveState(); renderAdminDashboard();
    };
    window.cycleLeagueStatus = () => {
        const modes = ['auto', 'active', 'locked'];
        const currentIdx = modes.indexOf(state.config.leagueStatus || 'auto');
        state.config.leagueStatus = modes[(currentIdx + 1) % modes.length];
        saveState(); renderAdminDashboard();
    };
    window.saveLeagueSchedule = () => {
        state.config.leagueDate = document.getElementById('leagueDate').value;
        state.config.leagueStartTime = document.getElementById('leagueStart').value;
        state.config.leagueEndTime = document.getElementById('leagueEnd').value;
        saveState();
        showToast('زمان‌بندی لیگ ذخیره شد', 'success');
    };
    window.sendSupportReply = (msgId) => {
        const reply = document.getElementById(`reply-${msgId}`).value.trim();
        if (!reply) return;
        const msg = state.supportMessages.find(m => m.id === msgId);
        if (msg) {
            msg.reply = reply;
            saveState();
            renderAdminDashboard();
            showToast('پاسخ ارسال شد', 'success');
        }
    };

    window.MapsTo('login');
})();
