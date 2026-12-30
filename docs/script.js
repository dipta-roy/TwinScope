document.addEventListener('DOMContentLoaded', () => {
    // 1. Scroll Progress Bar & Navbar State
    const nav = document.getElementById('navbar');
    const scrollProgress = document.getElementById('scrollProgress');

    const updateScrollUI = () => {
        const scrollTop = window.scrollY;
        if (nav) {
            nav.classList.toggle('scrolled', scrollTop > 40);
        }
        if (scrollProgress) {
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
            scrollProgress.style.width = `${Math.min(100, Math.max(0, pct))}%`;
        }
    };

    window.addEventListener('scroll', updateScrollUI, { passive: true });
    updateScrollUI();

    // 2. Mobile Navigation Toggle
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const navLinks = document.getElementById('navLinks');

    if (mobileMenuBtn && navLinks) {
        mobileMenuBtn.addEventListener('click', () => {
            const isOpen = navLinks.classList.toggle('open');
            mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
        });

        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('open');
                mobileMenuBtn.setAttribute('aria-expanded', 'false');
            });
        });
    }

    // 3. Scroll Reveal Observer
    const revealEls = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });

        revealEls.forEach(el => observer.observe(el));
    } else {
        revealEls.forEach(el => el.classList.add('visible'));
    }

    // 4. Feature Card Spotlight Hover
    document.querySelectorAll('.feature-card').forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
            card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
        });
    });

    // 5. Interactive Diff & Merge Playground
    const PRESETS = {
        proposal: {
            left: [
                'Project: Q4 Product Launch',
                'Owner: Marketing Team',
                'Launch Date: November 10',
                'Budget: $12,000',
                'Channels: Email, Social Media',
                'Status: Draft Review'
            ].join('\n'),
            right: [
                'Project: Q4 Product Launch (v1.3)',
                'Owner: Marketing & Design Team',
                'Launch Date: November 15',
                'Budget: $14,500',
                'Channels: Email, Social Media, Press',
                'Offline Privacy Check: Approved',
                'Status: Ready to Publish'
            ].join('\n')
        },
        budget: {
            left: [
                'Release Checklist',
                '1. Finalize product screenshots',
                '2. Review installer package',
                '3. Update website copy',
                '4. Send announcement email'
            ].join('\n'),
            right: [
                'Release Checklist (v1.3.0)',
                '1. Finalize product screenshots',
                '2. Verify digital signature on MSI',
                '3. Update website copy & theme',
                '4. Publish release notes',
                '5. Send announcement email'
            ].join('\n')
        }
    };

    const leftInput = document.getElementById('leftInput');
    const rightInput = document.getElementById('rightInput');
    const leftRendered = document.getElementById('leftRendered');
    const rightRendered = document.getElementById('rightRendered');
    const unifiedOutput = document.getElementById('unifiedOutput');
    const diffEditors = document.getElementById('diffEditors');
    const diffWorkspace = document.getElementById('diffWorkspace');
    const mergeWorkspace = document.getElementById('mergeWorkspace');
    const diffControls = document.getElementById('diffControls');
    const diffStatsBar = document.getElementById('diffStatsBar');
    const ignoreWsCheckbox = document.getElementById('ignoreWhitespace');
    const intralineCheckbox = document.getElementById('intralineHighlight');
    const presetSelect = document.getElementById('presetSelect');
    const statAdded = document.getElementById('statAdded');
    const statRemoved = document.getElementById('statRemoved');
    const statModified = document.getElementById('statModified');

    let activeMode = 'side-by-side';
    let currentPreset = 'proposal';

    const escapeHtml = (str) =>
        str.replace(/&/g, '&amp;')
           .replace(/</g, '&lt;')
           .replace(/>/g, '&gt;');

    const normalizeLine = (line, ignoreWs) => (ignoreWs ? line.trim() : line);

    // LCS-based line diff
    const computeLineDiff = (leftText, rightText, ignoreWs) => {
        const a = leftText.split('\n');
        const b = rightText.split('\n');
        const n = a.length;
        const m = b.length;

        const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
        for (let i = n - 1; i >= 0; i--) {
            for (let j = m - 1; j >= 0; j--) {
                if (normalizeLine(a[i], ignoreWs) === normalizeLine(b[j], ignoreWs)) {
                    dp[i][j] = dp[i + 1][j + 1] + 1;
                } else {
                    dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
                }
            }
        }

        const ops = [];
        let i = 0;
        let j = 0;
        while (i < n && j < m) {
            if (normalizeLine(a[i], ignoreWs) === normalizeLine(b[j], ignoreWs)) {
                ops.push({ type: 'same', left: a[i], right: b[j], leftNum: i + 1, rightNum: j + 1 });
                i++;
                j++;
            } else if (dp[i + 1][j] >= dp[i][j + 1]) {
                ops.push({ type: 'removed', left: a[i], leftNum: i + 1 });
                i++;
            } else {
                ops.push({ type: 'added', right: b[j], rightNum: j + 1 });
                j++;
            }
        }
        while (i < n) {
            ops.push({ type: 'removed', left: a[i], leftNum: i + 1 });
            i++;
        }
        while (j < m) {
            ops.push({ type: 'added', right: b[j], rightNum: j + 1 });
            j++;
        }
        return ops;
    };

    const highlightIntraline = (oldStr, newStr) => {
        let prefix = 0;
        const minLen = Math.min(oldStr.length, newStr.length);
        while (prefix < minLen && oldStr[prefix] === newStr[prefix]) {
            prefix++;
        }
        let suffix = 0;
        while (
            suffix < (minLen - prefix) &&
            oldStr[oldStr.length - 1 - suffix] === newStr[newStr.length - 1 - suffix]
        ) {
            suffix++;
        }

        const oldMid = oldStr.slice(prefix, oldStr.length - suffix);
        const newMid = newStr.slice(prefix, newStr.length - suffix);

        const leftHtml =
            escapeHtml(oldStr.slice(0, prefix)) +
            (oldMid ? `<span class="intraline-del">${escapeHtml(oldMid)}</span>` : '') +
            escapeHtml(oldStr.slice(oldStr.length - suffix));

        const rightHtml =
            escapeHtml(newStr.slice(0, prefix)) +
            (newMid ? `<span class="intraline-add">${escapeHtml(newMid)}</span>` : '') +
            escapeHtml(newStr.slice(newStr.length - suffix));

        return { leftHtml, rightHtml };
    };

    const makeDiffLine = (num, sign, htmlContent, cls) =>
        `<div class="diff-line ${cls}">` +
        `<span class="diff-line-num">${num ?? ''}</span>` +
        `<span class="diff-line-sign">${sign}</span>` +
        `<span class="diff-line-text">${htmlContent}</span>` +
        `</div>`;

    const renderDiff = () => {
        if (!leftInput || !rightInput) return;
        const ignoreWs = Boolean(ignoreWsCheckbox?.checked);
        const useIntraline = Boolean(intralineCheckbox?.checked);
        const ops = computeLineDiff(leftInput.value, rightInput.value, ignoreWs);

        let added = 0;
        let removed = 0;
        let modified = 0;

        // Pair adjacent removed + added blocks for side-by-side & intraline view
        const leftRows = [];
        const rightRows = [];
        const unifiedRows = [];

        for (let idx = 0; idx < ops.length; idx++) {
            const op = ops[idx];
            if (op.type === 'same') {
                const text = escapeHtml(op.left);
                leftRows.push(makeDiffLine(op.leftNum, ' ', text, 'diff-same'));
                rightRows.push(makeDiffLine(op.rightNum, ' ', escapeHtml(op.right), 'diff-same'));
                unifiedRows.push(makeDiffLine(op.rightNum, ' ', text, 'diff-same'));
            } else if (op.type === 'removed' && ops[idx + 1]?.type === 'added') {
                const nextOp = ops[idx + 1];
                modified++;
                if (useIntraline) {
                    const { leftHtml, rightHtml } = highlightIntraline(op.left, nextOp.right);
                    leftRows.push(makeDiffLine(op.leftNum, '-', leftHtml, 'diff-removed'));
                    rightRows.push(makeDiffLine(nextOp.rightNum, '+', rightHtml, 'diff-added'));
                    unifiedRows.push(makeDiffLine(op.leftNum, '-', leftHtml, 'diff-removed'));
                    unifiedRows.push(makeDiffLine(nextOp.rightNum, '+', rightHtml, 'diff-added'));
                } else {
                    leftRows.push(makeDiffLine(op.leftNum, '-', escapeHtml(op.left), 'diff-removed'));
                    rightRows.push(makeDiffLine(nextOp.rightNum, '+', escapeHtml(nextOp.right), 'diff-added'));
                    unifiedRows.push(makeDiffLine(op.leftNum, '-', escapeHtml(op.left), 'diff-removed'));
                    unifiedRows.push(makeDiffLine(nextOp.rightNum, '+', escapeHtml(nextOp.right), 'diff-added'));
                }
                idx++;
            } else if (op.type === 'removed') {
                removed++;
                const text = escapeHtml(op.left);
                leftRows.push(makeDiffLine(op.leftNum, '-', text, 'diff-removed'));
                rightRows.push(makeDiffLine('', ' ', '&nbsp;', 'diff-empty'));
                unifiedRows.push(makeDiffLine(op.leftNum, '-', text, 'diff-removed'));
            } else if (op.type === 'added') {
                added++;
                const text = escapeHtml(op.right);
                leftRows.push(makeDiffLine('', ' ', '&nbsp;', 'diff-empty'));
                rightRows.push(makeDiffLine(op.rightNum, '+', text, 'diff-added'));
                unifiedRows.push(makeDiffLine(op.rightNum, '+', text, 'diff-added'));
            }
        }

        if (leftRendered) leftRendered.innerHTML = leftRows.join('');
        if (rightRendered) rightRendered.innerHTML = rightRows.join('');
        if (unifiedOutput) unifiedOutput.innerHTML = unifiedRows.join('');

        if (statAdded) statAdded.textContent = String(added);
        if (statRemoved) statRemoved.textContent = String(removed);
        if (statModified) statModified.textContent = String(modified);
    };

    const loadPreset = (name) => {
        const key = name === 'reset' ? currentPreset : name;
        if (!PRESETS[key]) return;
        currentPreset = key;
        if (leftInput) leftInput.value = PRESETS[key].left;
        if (rightInput) rightInput.value = PRESETS[key].right;
        if (presetSelect && name === 'reset') {
            presetSelect.value = key;
        }
        renderDiff();
    };

    // Three-Way Merge Interactive Logic
    const MERGE_DATA = {
        base: 'Meeting Time: 10:00 AM\nLocation: Room 204\nAgenda: Q4 Review',
        left: 'Meeting Time: 11:00 AM\nLocation: Room 204\nAgenda: Q4 Review',
        right: 'Meeting Time: 2:00 PM\nLocation: Main Hall\nAgenda: Q4 Review'
    };

    const mergeLeftCode = document.getElementById('mergeLeftCode');
    const mergeBaseCode = document.getElementById('mergeBaseCode');
    const mergeRightCode = document.getElementById('mergeRightCode');
    const mergeOutputCode = document.getElementById('mergeOutputCode');
    const mergeStatusBadge = document.getElementById('mergeStatusBadge');

    const setMergeState = (choice) => {
        if (!mergeOutputCode || !mergeStatusBadge) return;
        if (choice === 'left') {
            mergeOutputCode.textContent = 'Meeting Time: 11:00 AM\nLocation: Main Hall  (auto-merged)\nAgenda: Q4 Review';
            mergeStatusBadge.textContent = 'Resolved (Your Edit)';
            mergeStatusBadge.className = 'merge-status resolved';
        } else if (choice === 'right') {
            mergeOutputCode.textContent = 'Meeting Time: 2:00 PM\nLocation: Main Hall\nAgenda: Q4 Review';
            mergeStatusBadge.textContent = 'Resolved (Teammate)';
            mergeStatusBadge.className = 'merge-status resolved';
        } else if (choice === 'both') {
            mergeOutputCode.textContent = 'Meeting Time: 11:00 AM (backup: 2:00 PM)\nLocation: Main Hall\nAgenda: Q4 Review';
            mergeStatusBadge.textContent = 'Resolved (Kept Both)';
            mergeStatusBadge.className = 'merge-status resolved';
        } else {
            mergeOutputCode.textContent =
                '<<<<<<< YOUR EDITS\nMeeting Time: 11:00 AM\n=======\nMeeting Time: 2:00 PM\n>>>>>>> TEAMMATE\nLocation: Main Hall\nAgenda: Q4 Review';
            mergeStatusBadge.textContent = 'Conflict Detected';
            mergeStatusBadge.className = 'merge-status conflict';
        }
    };

    if (mergeLeftCode && mergeBaseCode && mergeRightCode) {
        mergeLeftCode.textContent = MERGE_DATA.left;
        mergeBaseCode.textContent = MERGE_DATA.base;
        mergeRightCode.textContent = MERGE_DATA.right;
        setMergeState('reset');

        document.querySelectorAll('.merge-action-btn').forEach(btn => {
            btn.addEventListener('click', () => setMergeState(btn.dataset.pick));
        });
    }

    // Playground Tab Switching
    document.querySelectorAll('.tab-btn').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(t => {
                t.classList.remove('active');
                t.setAttribute('aria-selected', 'false');
            });
            tab.classList.add('active');
            tab.setAttribute('aria-selected', 'true');
            activeMode = tab.dataset.mode;

            if (activeMode === 'three-way') {
                diffWorkspace?.classList.add('hidden');
                diffControls?.classList.add('hidden');
                diffStatsBar?.classList.add('hidden');
                mergeWorkspace?.classList.remove('hidden');
            } else {
                mergeWorkspace?.classList.add('hidden');
                diffWorkspace?.classList.remove('hidden');
                diffControls?.classList.remove('hidden');
                diffStatsBar?.classList.remove('hidden');

                if (activeMode === 'unified') {
                    diffEditors?.classList.add('hidden');
                    unifiedOutput?.classList.remove('hidden');
                } else {
                    unifiedOutput?.classList.add('hidden');
                    diffEditors?.classList.remove('hidden');
                }
            }
        });
    });

    leftInput?.addEventListener('input', renderDiff);
    rightInput?.addEventListener('input', renderDiff);
    ignoreWsCheckbox?.addEventListener('change', renderDiff);
    intralineCheckbox?.addEventListener('change', renderDiff);
    presetSelect?.addEventListener('change', (e) => loadPreset(e.target.value));
    loadPreset('proposal');

    // 6. Keyboard Shortcuts Category Filter
    const filterButtons = document.querySelectorAll('.filter-btn');
    const shortcutItems = document.querySelectorAll('.shortcut-item');

    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const category = btn.dataset.category;

            shortcutItems.forEach(item => {
                const match = category === 'all' || item.dataset.category === category;
                item.classList.toggle('hidden', !match);
            });
        });
    });

    // 7. Copy CLI Commands
    const copyCliBtn = document.getElementById('copyCliBtn');
    const cliSnippet = document.getElementById('cliSnippet');

    if (copyCliBtn && cliSnippet) {
        copyCliBtn.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(cliSnippet.textContent.trim());
                const span = copyCliBtn.querySelector('span');
                const icon = copyCliBtn.querySelector('i');
                if (span) span.textContent = 'Copied!';
                if (icon) icon.className = 'fa-solid fa-check';
                setTimeout(() => {
                    if (span) span.textContent = 'Copy';
                    if (icon) icon.className = 'fa-regular fa-copy';
                }, 2000);
            } catch {
                // Clipboard API may be blocked in non-HTTPS contexts
            }
        });
    }

    // 8. Enhanced Image Lightbox Modal
    const modal = document.getElementById('imageModal');
    const modalImg = document.getElementById('modalImg');
    const captionText = document.getElementById('modalCaption');
    const closeBtn = document.querySelector('.close-modal');
    const modalPrev = document.getElementById('modalPrev');
    const modalNext = document.getElementById('modalNext');
    const screenshotCards = Array.from(document.querySelectorAll('.screenshot-card'));
    let currentImgIndex = 0;

    const showImageAt = (index) => {
        if (!screenshotCards.length || !modal || !modalImg || !captionText) return;
        currentImgIndex = (index + screenshotCards.length) % screenshotCards.length;
        const img = screenshotCards[currentImgIndex].querySelector('.screenshot-img');
        if (!img) return;
        modalImg.src = img.src;
        modalImg.alt = img.alt;
        captionText.textContent = img.alt;
    };

    const openModal = (index) => {
        if (!modal) return;
        showImageAt(index);
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    };

    const closeModal = () => {
        if (!modal) return;
        modal.classList.remove('show');
        setTimeout(() => {
            modal.style.display = 'none';
        }, 250);
    };

    screenshotCards.forEach((card, idx) => {
        card.addEventListener('click', () => openModal(idx));
    });

    closeBtn?.addEventListener('click', closeModal);
    modalPrev?.addEventListener('click', (e) => {
        e.stopPropagation();
        showImageAt(currentImgIndex - 1);
    });
    modalNext?.addEventListener('click', (e) => {
        e.stopPropagation();
        showImageAt(currentImgIndex + 1);
    });

    modal?.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', (e) => {
        if (!modal || modal.style.display !== 'flex') return;
        if (e.key === 'Escape') closeModal();
        else if (e.key === 'ArrowLeft') showImageAt(currentImgIndex - 1);
        else if (e.key === 'ArrowRight') showImageAt(currentImgIndex + 1);
    });
});
