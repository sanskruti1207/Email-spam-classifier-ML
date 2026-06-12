document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const emailInput = document.getElementById('emailInput');
    const charCountDisplay = document.getElementById('charCountDisplay');
    const wordCountDisplay = document.getElementById('wordCountDisplay');
    const readTimeDisplay = document.getElementById('readTimeDisplay');
    const classifyBtn = document.getElementById('classifyBtn');
    const resetBtn = document.getElementById('resetBtn');
    const errorAlert = document.getElementById('errorAlert');
    const errorAlertMsg = document.getElementById('errorAlertMsg');
    
    // Theme Toggler & Clock Display
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const clockDisplay = document.getElementById('clockDisplay');

    // States
    const idleState = document.getElementById('idleState');
    const analyzingState = document.getElementById('analyzingState');
    const resultDashboard = document.getElementById('resultDashboard');

    // Results Dashboard Panels
    const verdictBanner = document.getElementById('verdictBanner');
    const verdictIcon = document.getElementById('verdictIcon');
    const verdictTitle = document.getElementById('verdictTitle');
    const verdictDescription = document.getElementById('verdictDescription');
    
    const gaugeFill = document.getElementById('gaugeFill');
    const gaugeValText = document.getElementById('gaugeValText');
    const keywordsBadges = document.getElementById('keywordsBadges');

    // Statistics Tiles
    const statLinksCount = document.getElementById('statLinksCount');
    const statSpecialCount = document.getElementById('statSpecialCount');
    const statWordsCount = document.getElementById('statWordsCount');
    const statCharsCount = document.getElementById('statCharsCount');

    // History elements
    const historyPlaceholder = document.getElementById('historyPlaceholder');
    const historyList = document.getElementById('historyList');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');

    // Actions
    const copyResultBtn = document.getElementById('copyResultBtn');
    const pdfReportBtn = document.getElementById('pdfReportBtn');
    const toastContainer = document.getElementById('toastContainer');

    // Quick Demo Buttons
    const demoButtons = document.querySelectorAll('.demo-btn');

    // --- SMTP Header Simulator Toggles ---
    const accordionTrigger = document.getElementById('accordionTrigger');
    const accordionContent = document.getElementById('accordionContent');
    const headersAccordion = document.querySelector('.headers-accordion');
    
    const senderInput = document.getElementById('senderInput');
    const spfSelect = document.getElementById('spfSelect');
    const dkimSelect = document.getElementById('dkimSelect');
    const dmarcSelect = document.getElementById('dmarcSelect');
    
    // Gateway Verdict Badges
    const spfVerdictPill = document.getElementById('spfVerdictPill');
    const dkimVerdictPill = document.getElementById('dkimVerdictPill');
    const dmarcVerdictPill = document.getElementById('dmarcVerdictPill');
    const spoofWarningAlert = document.getElementById('spoofWarningAlert');
    const spoofWarningMsg = document.getElementById('spoofWarningMsg');

    // Global variables
    let probabilityChartInstance = null;
    let typingTimer = null;
    let placeholderIndex = 0;
    let currentPredictionData = null; // Store for copy/pdf actions

    // Sample emails for typing placeholder animation
    const typingPhrases = [
        "Congratulations! You won a free iPhone. Claim reward now...",
        "Hi Team, please review the Q3 marketing budget draft attached...",
        "URGENT: Suspicious bank login detected. Click here to verify...",
        "Hey, are we still meeting for lunch tomorrow at 1:00 PM?..."
    ];

    // --- 1. Typing Placeholder Animation ---
    let txt = "";
    let charIdx = 0;
    let isDeleting = false;

    function typePlaceholder() {
        const fullTxt = typingPhrases[placeholderIndex];
        
        if (isDeleting) {
            txt = fullTxt.substring(0, charIdx - 1);
            charIdx--;
        } else {
            txt = fullTxt.substring(0, charIdx + 1);
            charIdx++;
        }

        emailInput.setAttribute('placeholder', txt);

        let typeSpeed = isDeleting ? 30 : 60;

        if (!isDeleting && txt === fullTxt) {
            typeSpeed = 2000; // Pause at end of text
            isDeleting = true;
        } else if (isDeleting && txt === '') {
            isDeleting = false;
            placeholderIndex = (placeholderIndex + 1) % typingPhrases.length;
            typeSpeed = 500; // Pause before next text
        }

        typingTimer = setTimeout(typePlaceholder, typeSpeed);
    }
    typePlaceholder();

    // Stop placeholder animation on focus
    emailInput.addEventListener('focus', () => {
        clearTimeout(typingTimer);
        emailInput.setAttribute('placeholder', 'Paste or type email text here...');
    });

    emailInput.addEventListener('blur', () => {
        if (!emailInput.value) {
            charIdx = 0;
            isDeleting = false;
            typePlaceholder();
        }
    });

    // --- 2. Text Area Metrics Calculation ---
    emailInput.addEventListener('input', () => {
        const text = emailInput.value;
        const charCount = text.length;

        // Character count warning limit
        charCountDisplay.textContent = `${charCount} / 5000 chars`;
        if (charCount > 4500) {
            charCountDisplay.classList.add('limit-warning');
        } else {
            charCountDisplay.classList.remove('limit-warning');
        }

        // Word count
        const words = text.trim().split(/\s+/).filter(w => w.length > 0);
        const wordCount = words.length;
        wordCountDisplay.textContent = `${wordCount} word${wordCount === 1 ? '' : 's'}`;

        // Estimated reading time (average 200 wpm)
        const readTime = Math.ceil(wordCount / 200);
        readTimeDisplay.textContent = `~${wordCount > 0 ? readTime : 0} min read`;

        if (charCount > 0) {
            errorAlert.classList.add('hidden');
        }
    });

    // --- 3. SMTP Headers Accordion Logic ---
    accordionTrigger.addEventListener('click', () => {
        const isOpen = !accordionContent.classList.contains('hidden');
        if (isOpen) {
            accordionContent.classList.add('hidden');
            headersAccordion.classList.remove('open');
        } else {
            accordionContent.classList.remove('hidden');
            headersAccordion.classList.add('open');
        }
    });

    // --- 4. Light/Dark Mode Toggler ---
    // Default to Dark theme, toggle to Light
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        themeToggleBtn.innerHTML = `<i class="fa-solid fa-moon"></i>`;
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        themeToggleBtn.innerHTML = `<i class="fa-solid fa-sun"></i>`;
    }

    themeToggleBtn.addEventListener('click', () => {
        if (document.body.classList.contains('light-theme')) {
            document.body.classList.remove('light-theme');
            document.body.classList.add('dark-theme');
            themeToggleBtn.innerHTML = `<i class="fa-solid fa-sun"></i>`;
            localStorage.setItem('theme', 'dark');
            showToast('Swapped to Dark Theme', 'info');
            
            // Re-render chart if active to match dark text colors
            if (currentPredictionData) {
                renderProbabilityChart(currentPredictionData.safe_probability, currentPredictionData.spam_probability);
            }
        } else {
            document.body.classList.remove('dark-theme');
            document.body.classList.add('light-theme');
            themeToggleBtn.innerHTML = `<i class="fa-solid fa-moon"></i>`;
            localStorage.setItem('theme', 'light');
            showToast('Swapped to Light Theme', 'info');
            
            // Re-render chart if active to match light text colors
            if (currentPredictionData) {
                renderProbabilityChart(currentPredictionData.safe_probability, currentPredictionData.spam_probability);
            }
        }
    });

    // --- 5. Classify Email Ingestion API ---
    async function classifyEmail() {
        const text = emailInput.value.trim();

        if (!text) {
            showErrorAlert('Empty Ingestion: Please insert text before classification.');
            showToast('Classification failed: Input is empty', 'error');
            return;
        }

        // Reset UI State
        errorAlert.classList.add('hidden');
        idleState.classList.add('hidden');
        resultDashboard.classList.add('hidden');
        analyzingState.classList.remove('hidden');
        setControlsState(true);

        try {
            const response = await fetch('/predict', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    email: text,
                    sender: senderInput.value.trim(),
                    spf: spfSelect.value,
                    dkim: dkimSelect.value,
                    dmarc: dmarcSelect.value
                })
            });

            const data = await response.json();

            if (!response.ok || data.status === 'error') {
                throw new Error(data.message || 'API classification failure.');
            }

            currentPredictionData = data;

            // Save to history list
            saveToHistory(data);

            // Display results with dynamic delay for loading scanner feel
            setTimeout(() => {
                renderDashboardResults(data);
                analyzingState.classList.add('hidden');
                resultDashboard.classList.remove('hidden');
                showToast('Email successfully analyzed!', 'success');
            }, 1000);

        } catch (error) {
            console.error(error);
            showErrorAlert(error.message || 'Failed to establish connection to AI Engine.');
            showToast('Analysis error occurred', 'error');
            analyzingState.classList.add('hidden');
            idleState.classList.remove('hidden');
        } finally {
            setControlsState(false);
        }
    }

    classifyBtn.addEventListener('click', classifyEmail);

    // Ctrl + Enter Keyboard shortcut
    emailInput.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            classifyEmail();
        }
    });

    // --- 6. Reset Ingestion Action ---
    resetBtn.addEventListener('click', () => {
        // Rotates reset icon on click
        const icon = resetBtn.querySelector('i');
        icon.style.transform = 'rotate(-360deg)';
        icon.style.transition = 'transform 0.5s ease';
        setTimeout(() => { icon.style.transform = ''; icon.style.transition = ''; }, 500);

        emailInput.value = '';
        charCountDisplay.textContent = '0 / 5000 chars';
        wordCountDisplay.textContent = '0 words';
        readTimeDisplay.textContent = '~0 min read';
        charCountDisplay.classList.remove('limit-warning');

        // Clear Simulated Headers
        senderInput.value = '';
        spfSelect.value = 'NONE';
        dkimSelect.value = 'NONE';
        dmarcSelect.value = 'NONE';
        accordionContent.classList.add('hidden');
        headersAccordion.classList.remove('open');

        errorAlert.classList.add('hidden');
        analyzingState.classList.add('hidden');
        resultDashboard.classList.add('hidden');
        idleState.classList.remove('hidden');
        
        resultDashboard.classList.remove('spam-active', 'safe-active');
        currentPredictionData = null;

        // Reset placeholder typing
        clearTimeout(typingTimer);
        charIdx = 0;
        isDeleting = false;
        typePlaceholder();

        showToast('System variables reset.', 'info');
    });

    // --- 7. Quick Demo Buttons Binding ---
    demoButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const demoType = btn.getAttribute('data-demo');
            let text = "";
            let senderVal = "";
            let spfVal = "NONE";
            let dkimVal = "NONE";
            let dmarcVal = "NONE";
            
            if (demoType === 'safe') {
                text = "Hello, please find the meeting agenda attached for tomorrow.";
                senderVal = "colleague@company.com";
                spfVal = "PASS";
                dkimVal = "PASS";
                dmarcVal = "PASS";
            } else if (demoType === 'spam1') {
                text = "Congratulations! You have won a free iPhone. Click here to claim your prize.";
                senderVal = "rewards-center@lucky-winners.net";
                spfVal = "PASS";
                dkimVal = "NONE";
                dmarcVal = "NONE";
            } else if (demoType === 'spam2') {
                text = "URGENT: Your account has been suspended. Please click this link to verify your identity and restore access.";
                senderVal = "security@paypal.com";
                spfVal = "FAIL";
                dkimVal = "FAIL";
                dmarcVal = "FAIL";
            }

            emailInput.value = text;
            senderInput.value = senderVal;
            spfSelect.value = spfVal;
            dkimSelect.value = dkimVal;
            dmarcSelect.value = dmarcVal;
            
            // Expand simulated SMTP headers accordion to show variables
            accordionContent.classList.remove('hidden');
            headersAccordion.classList.add('open');

            // Dispatch input event to update counters
            emailInput.dispatchEvent(new Event('input'));
            
            // Trigger classification
            classifyEmail();
            showToast(`Loaded ${btn.textContent.trim()} demo sample.`, 'info');
        });
    });

    // --- 8. Result Dashboard Renderer ---
    function renderDashboardResults(data) {
        const isSpam = data.prediction === 'Spam';

        // Toggle safe/spam state classes on dashboard card
        resultDashboard.classList.remove('spam-active', 'safe-active');
        if (isSpam) {
            resultDashboard.classList.add('spam-active');
            verdictIcon.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i>`;
            verdictTitle.textContent = 'Spam Detected';
            verdictDescription.textContent = 'Linguistic analysis indicates suspicious promotional, malware, or phishing indicators.';
        } else {
            resultDashboard.classList.add('safe-active');
            verdictIcon.innerHTML = `<i class="fa-solid fa-circle-check"></i>`;
            verdictTitle.textContent = 'Safe Email';
            verdictDescription.textContent = 'No threat indicators identified. Linguistic features align with legitimate peer communication.';
        }

        // Render SMTP Gateway Authentication results
        const gateway = data.security_gateway;
        if (gateway) {
            updateAuthBadge('spfVerdictPill', gateway.spf_status);
            updateAuthBadge('dkimVerdictPill', gateway.dkim_status);
            updateAuthBadge('dmarcVerdictPill', gateway.dmarc_status);
            
            if (gateway.spoof_alert || gateway.auth_warnings.length > 0) {
                spoofWarningAlert.classList.remove('hidden');
                spoofWarningMsg.innerHTML = gateway.auth_warnings.map(w => `• ${w}`).join('<br>');
            } else {
                spoofWarningAlert.classList.add('hidden');
            }
        }

        // Circular Gauge Stroke-dashoffset Animation
        const confidence = data.confidence;
        const radius = 42;
        const circumference = 2 * Math.PI * radius; // ~263.89
        const strokeOffset = circumference - (confidence / 100) * circumference;

        gaugeFill.style.strokeDasharray = circumference;
        gaugeFill.style.strokeDashoffset = circumference; // Set start
        setTimeout(() => {
            gaugeFill.style.strokeDashoffset = strokeOffset;
        }, 150);

        // Count up animation for number
        animateGaugePercentage(confidence);

        // Render Chart.js
        renderProbabilityChart(data.safe_probability, data.spam_probability);

        // Populate Suspicious Keywords
        keywordsBadges.innerHTML = '';
        if (data.suspicious_keywords && data.suspicious_keywords.length > 0) {
            data.suspicious_keywords.forEach(kw => {
                const span = document.createElement('span');
                span.className = 'badge-tag';
                span.innerHTML = `<i class="fa-solid fa-tag"></i> ${kw}`;
                keywordsBadges.appendChild(span);
            });
        } else {
            keywordsBadges.innerHTML = `<span class="badge-tag" style="border-style: dashed; color: var(--text-muted);"><i class="fa-solid fa-ban"></i> None Detected</span>`;
        }

        // Statistics Grid Calculations
        statLinksCount.textContent = data.link_count;
        
        // Count special chars
        const specMatches = data.original_text.match(/[!@#$%^&*(),.?":{}|<>]/g);
        statSpecialCount.textContent = specMatches ? specMatches.length : 0;
        
        statWordsCount.textContent = data.word_count;
        statCharsCount.textContent = data.character_count;
    }

    function updateAuthBadge(pillId, status) {
        const pill = document.getElementById(pillId);
        if (!pill) return;
        const tag = pill.querySelector('.auth-status-tag');
        if (!tag) return;
        
        tag.textContent = status;
        tag.className = 'auth-status-tag'; // clear classes
        
        if (status === 'PASS') {
            tag.classList.add('status-pass');
        } else if (status === 'FAIL') {
            tag.classList.add('status-fail');
        } else {
            tag.classList.add('status-none');
        }
    }

    function animateGaugePercentage(targetVal) {
        let currentVal = 0;
        const duration = 1000; // match CSS transitions
        const stepTime = Math.abs(Math.floor(duration / targetVal));
        
        const timer = setInterval(() => {
            currentVal++;
            gaugeValText.textContent = `${currentVal}%`;
            if (currentVal >= Math.floor(targetVal)) {
                gaugeValText.textContent = `${targetVal.toFixed(1)}%`;
                clearInterval(timer);
            }
        }, stepTime);
    }

    function renderProbabilityChart(safeVal, spamVal) {
        const ctx = document.getElementById('probabilityChart').getContext('2d');
        
        // Destroy existing chart instance to avoid canvases overlapping
        if (probabilityChartInstance !== null) {
            probabilityChartInstance.destroy();
        }

        const isDark = document.body.classList.contains('dark-theme');
        const textColor = isDark ? '#94a3b8' : '#475569';
        const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';

        probabilityChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Safe %', 'Spam %'],
                datasets: [{
                    data: [safeVal, spamVal],
                    backgroundColor: [
                        'rgba(0, 255, 153, 0.2)', // safe green
                        'rgba(255, 42, 95, 0.2)'    // spam red
                    ],
                    borderColor: [
                        '#00ff99',
                        '#ff2a5f'
                    ],
                    borderWidth: 2,
                    borderRadius: 6,
                    barThickness: 16
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return ` Probability: ${context.parsed.x.toFixed(1)}%`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        min: 0,
                        max: 100,
                        grid: { color: gridColor },
                        ticks: { color: textColor, font: { family: 'JetBrains Mono', size: 10 } }
                    },
                    y: {
                        grid: { display: false },
                        ticks: { color: textColor, font: { family: 'Nunito', size: 12, weight: 'bold' } }
                    }
                }
            }
        });
    }

    // --- 9. Copy and PDF Reports ---
    copyResultBtn.addEventListener('click', () => {
        if (!currentPredictionData) return;

        const d = currentPredictionData;
        const g = d.security_gateway;
        const report = `
=========================================
      SPAMSHIELD DIAGNOSTIC REPORT      
=========================================
Prediction:       ${d.prediction.toUpperCase() === 'SPAM' ? 'SPAM DETECTED' : 'SAFE EMAIL (HAM)'}
Confidence:       ${d.confidence}%
-----------------------------------------
Spam Probability: ${d.spam_probability}%
Safe Probability: ${d.safe_probability}%
-----------------------------------------
SMTP SENDER:      ${g?.sender_address || 'Not Provided'}
SPF Status:       ${g?.spf_status || 'NONE'}
DKIM Status:      ${g?.dkim_status || 'NONE'}
DMARC Status:     ${g?.dmarc_status || 'NONE'}
Spoofing Threat:  ${g?.spoof_alert ? 'YES' : 'NO'}
-----------------------------------------
Suspicious Words: ${d.suspicious_keywords.length > 0 ? d.suspicious_keywords.join(', ') : 'None'}
Links Found:      ${d.link_count}
Special Chars:    ${d.original_text.match(/[!@#$%^&*(),.?":{}|<>]/g)?.length || 0}
Word Count:       ${d.word_count}
Char Count:       ${d.character_count}
=========================================
        AI Engine Diagnosis Done        
`;

        navigator.clipboard.writeText(report.trim())
            .then(() => {
                showToast('Report copied to clipboard!', 'success');
            })
            .catch(() => {
                showToast('Copy failed.', 'error');
            });
    });

    pdfReportBtn.addEventListener('click', () => {
        if (!currentPredictionData) return;

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });

        const d = currentPredictionData;
        const isSpam = d.prediction === 'Spam';
        const primaryColor = isSpam ? [255, 42, 95] : [0, 255, 153];
        
        // Header Banner
        doc.setFillColor(15, 23, 42); // Navy Dark
        doc.rect(0, 0, 210, 42, 'F');
        
        doc.setTextColor(255, 255, 255);
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(22);
        doc.text('SPAMSHIELD DIAGNOSTIC REPORT', 15, 18);
        
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(`Generated on: ${new Date().toLocaleString()}`, 15, 26);
        doc.text('Model Engine: Multinomial Naive Bayes (TF-IDF Vectorizer)', 15, 32);

        // Results Box Card
        doc.setDrawColor(...primaryColor);
        doc.setLineWidth(1);
        doc.setFillColor(248, 250, 252);
        doc.rect(15, 52, 180, 24, 'FD');

        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(71, 85, 105);
        doc.text('CLASSIFICATION DECISION', 20, 58);

        doc.setFontSize(16);
        doc.setTextColor(...primaryColor);
        doc.text(isSpam ? 'SPAM DETECTED' : 'SAFE EMAIL (HAM)', 20, 68);

        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text(`Confidence Rating: ${d.confidence}%`, 130, 67);

        // Probabilities Table
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text('Statistical Probabilities', 15, 92);
        doc.line(15, 94, 195, 94);

        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(`Spam Probability:`, 20, 102);
        doc.text(`${d.spam_probability}%`, 80, 102);

        doc.text(`Safe Probability:`, 20, 108);
        doc.text(`${d.safe_probability}%`, 80, 108);

        // Security Gateway Audit Table
        doc.setFont('Helvetica', 'bold');
        doc.text('SMTP Gateway Authentication Audit', 15, 120);
        doc.line(15, 122, 195, 122);

        doc.setFont('Helvetica', 'normal');
        doc.text(`Sender (From):`, 20, 130);
        doc.text(`${d.security_gateway?.sender_address || 'Not Provided'}`, 80, 130);

        doc.text(`SPF Alignment:`, 20, 136);
        doc.text(`${d.security_gateway?.spf_status || 'NONE'}`, 80, 136);

        doc.text(`DKIM Signature:`, 20, 142);
        doc.text(`${d.security_gateway?.dkim_status || 'NONE'}`, 80, 142);

        doc.text(`DMARC Alignment:`, 20, 148);
        doc.text(`${d.security_gateway?.dmarc_status || 'NONE'}`, 80, 148);

        // Metrics Table
        doc.setFont('Helvetica', 'bold');
        doc.text('Linguistic Parameters', 15, 160);
        doc.line(15, 162, 195, 162);

        doc.setFont('Helvetica', 'normal');
        doc.text('Total Word Count:', 20, 170);
        doc.text(`${d.word_count}`, 80, 170);

        doc.text('Character Count:', 20, 176);
        doc.text(`${d.character_count}`, 80, 176);

        doc.text('Hyperlinks Count:', 20, 182);
        doc.text(`${d.link_count}`, 80, 182);

        doc.text('Suspicious Keywords Detected:', 20, 188);
        const kws = d.suspicious_keywords.length > 0 ? d.suspicious_keywords.join(', ') : 'None';
        doc.text(kws, 80, 188);

        // Text Snippet
        doc.setFont('Helvetica', 'bold');
        doc.text('Analyzed Text Content (Snippet)', 15, 202);
        doc.line(15, 204, 195, 204);

        doc.setFont('Helvetica', 'oblique');
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        const textSnippet = d.original_text.substring(0, 300) + (d.original_text.length > 300 ? '...' : '');
        const splitText = doc.splitTextToSize(textSnippet, 170);
        doc.text(splitText, 20, 212);

        // Security Advice Box
        doc.setFillColor(isSpam ? 254 : 240, isSpam ? 242 : 253, isSpam ? 242 : 250);
        doc.setDrawColor(isSpam ? 255 : 0, isSpam ? 42 : 255, isSpam ? 95 : 153);
        doc.rect(15, 250, 180, 24, 'FD');

        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(isSpam ? 153 : 6, isSpam ? 27 : 95, isSpam ? 27 : 70);
        doc.text('RECOMMENDED ACTION', 20, 256);

        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(15, 23, 42);
        
        let advice = isSpam 
            ? 'CAUTION: This email triggers spam nodes. Do not click links, download attachments, or reply with personal data.'
            : 'RESOLVED: The message text has passed spam filters. Clean communication template verified.';
            
        if (d.security_gateway?.spf_status === 'FAIL' || d.security_gateway?.dkim_status === 'FAIL' || d.security_gateway?.spoof_alert) {
            advice = 'DANGER: Failed SMTP sender validation or Brand Spoofing detected. Threat quarantined. Do NOT open!';
        }
        
        doc.text(advice, 20, 265);

        // Save PDF
        doc.save(`SpamShield_Report_${Date.now()}.pdf`);
        showToast('PDF Report downloaded!', 'success');
    });

    // --- 10. LocalStorage History Logs Drawer ---
    function saveToHistory(data) {
        let history = JSON.parse(localStorage.getItem('spam_history')) || [];
        
        // Remove duplicates of identical messages
        history = history.filter(item => item.original_text !== data.original_text);

        // Add to list start
        history.unshift({
            original_text: data.original_text,
            prediction: data.prediction,
            confidence: data.confidence,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });

        // Cap history at 5 items
        if (history.length > 5) {
            history.pop();
        }

        localStorage.setItem('spam_history', JSON.stringify(history));
        renderHistoryList();
    }

    function renderHistoryList() {
        const history = JSON.parse(localStorage.getItem('spam_history')) || [];
        historyList.innerHTML = '';

        if (history.length === 0) {
            historyPlaceholder.classList.remove('hidden');
            return;
        }

        historyPlaceholder.classList.add('hidden');

        history.forEach(item => {
            const li = document.createElement('li');
            li.className = 'history-item';
            
            const isSpam = item.prediction === 'Spam';
            const snippet = item.original_text.substring(0, 28) + (item.original_text.length > 28 ? '...' : '');

            li.innerHTML = `
                <div class="hist-details">
                    <span class="hist-snippet">${escapeHtml(snippet)}</span>
                    <span class="hist-time">${item.time}</span>
                </div>
                <div class="hist-badges">
                    <span class="hist-badge ${isSpam ? 'spam' : 'ham'}">${isSpam ? 'Spam' : 'Safe'}</span>
                    <span class="hist-conf">${item.confidence.toFixed(1)}%</span>
                </div>
            `;

            // Click log to reload
            li.addEventListener('click', () => {
                emailInput.value = item.original_text;
                emailInput.dispatchEvent(new Event('input'));
                classifyEmail();
                showToast('Reloaded email from history logs.', 'info');
            });

            historyList.appendChild(li);
        });
    }

    clearHistoryBtn.addEventListener('click', () => {
        localStorage.removeItem('spam_history');
        renderHistoryList();
        showToast('History logs cleared.', 'info');
    });

    // Load history list on startup
    renderHistoryList();

    // --- 11. Toast Notification Manager ---
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let icon = '<i class="fa-solid fa-circle-info"></i>';
        if (type === 'success') {
            icon = '<i class="fa-solid fa-circle-check"></i>';
        } else if (type === 'error') {
            icon = '<i class="fa-solid fa-circle-exclamation"></i>';
        }

        toast.innerHTML = `
            ${icon}
            <span>${message}</span>
        `;

        toastContainer.appendChild(toast);

        // Trigger slide-in anim, hold, and fade-out
        setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 3000);
    }

    // --- Core Helper Functions ---
    function setControlsState(disabled) {
        classifyBtn.disabled = disabled;
        resetBtn.disabled = disabled;
        emailInput.disabled = disabled;
    }

    function showErrorAlert(message) {
        errorAlertMsg.textContent = message;
        errorAlert.classList.remove('hidden');
    }

    function escapeHtml(unsafe) {
        return unsafe
             .replace(/&/g, "&amp;")
             .replace(/</g, "&lt;")
             .replace(/>/g, "&gt;")
             .replace(/"/g, "&quot;")
             .replace(/'/g, "&#039;");
    }

    // --- 12. Real-time calendar & clock update ---
    function updateClock() {
        const now = new Date();
        
        const options = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' };
        const dateStr = now.toLocaleDateString('en-US', options);
        
        let hours = now.getHours();
        let minutes = now.getMinutes();
        let seconds = now.getSeconds();
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        minutes = minutes < 10 ? '0' + minutes : minutes;
        seconds = seconds < 10 ? '0' + seconds : seconds;
        
        const timeStr = `${hours}:${minutes}:${seconds} ${ampm}`;
        
        clockDisplay.innerHTML = `<i class="fa-regular fa-calendar-days"></i> ${dateStr} &nbsp;|&nbsp; <i class="fa-regular fa-clock"></i> ${timeStr}`;
    }
    setInterval(updateClock, 1000);
    updateClock();
});
