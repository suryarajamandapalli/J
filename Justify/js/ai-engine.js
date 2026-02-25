// js/ai-engine.js
document.addEventListener('DOMContentLoaded', () => {
    const startAnalysisBtn = document.getElementById('start-analysis-btn');
    const analyzeBtn = document.getElementById('start-full-analysis');
    const overlay = document.getElementById('analyzing-overlay');
    const statusText = document.getElementById('analysis-status');
    const nextBtns = document.querySelectorAll('.next-query-step');

    let currentData = {
        title: "",
        district: localStorage.getItem('justify_user_district') || "",
        state: localStorage.getItem('justify_user_state') || "",
        region: (localStorage.getItem('justify_user_village') || "") + ", " + (localStorage.getItem('justify_user_district') || "Local") + ", " + (localStorage.getItem('justify_user_state') || "India"),
        date: new Date().toLocaleDateString('en-IN'),
        category: "Determining (Automated Selection)",
        narrative: "",
        files: []
    };

    let selectedFiles = [];

    // Navigation Logic
    nextBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const nextStep = btn.getAttribute('data-next');
            if (nextStep === "3") {
                const narrative = document.getElementById('case-narrative').value;
                if (!narrative && selectedFiles.length === 0) {
                    alert("Please provide a narrative or upload documents.");
                    return;
                }
                currentData.narrative = narrative;
                document.getElementById('summ-narrative').textContent = narrative.substring(0, 100) + "...";

                document.getElementById('q-step-1').style.display = 'none';
                document.getElementById('q-step-3').style.display = 'block';
                document.querySelectorAll('.step-circle')[1].classList.add('active');
            }
        });
    });

    // File Upload Logic
    const dropZone = document.getElementById('file-drop-zone');
    const fileInput = document.getElementById('case-files');
    const fileListEl = document.getElementById('selected-files');

    if (dropZone) {
        dropZone.addEventListener('click', () => fileInput.click());
        dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            handleFiles(e.dataTransfer.files);
        });
        fileInput.addEventListener('change', (e) => handleFiles(e.target.files));
    }

    function handleFiles(files) {
        selectedFiles = [...selectedFiles, ...Array.from(files)];
        updateFileList();
    }

    function updateFileList() {
        fileListEl.innerHTML = '';
        selectedFiles.forEach((file, index) => {
            const badge = document.createElement('div');
            badge.style = "background: rgba(0,0,0,0.05); padding: 4px 12px; border-radius: 4px; margin: 4px; font-size: 0.8rem; display: inline-block;";
            badge.innerHTML = `<span>${file.name}</span> <span style="cursor:pointer; color: red; margin-left: 8px;" onclick="window.removeFile(${index})">×</span>`;
            fileListEl.appendChild(badge);
        });
    }

    window.removeFile = (index) => {
        selectedFiles.splice(index, 1);
        updateFileList();
    };

    analyzeBtn.addEventListener('click', () => {
        overlay.style.display = 'flex';
        const statuses = [
            "Initializing Legal RAG pipeline...",
            "Indexing relevant Indian Penal Code sections...",
            "Consulting Transfer of Property Act (TPA)...",
            "Checking localized State enactments...",
            "Generating risk mitigation report..."
        ];

        let i = 0;
        const interval = setInterval(() => {
            statusText.textContent = statuses[i];
            i++;
            if (i >= statuses.length) {
                clearInterval(interval);
                performRealAIAnalysis();
            }
        }, 1000);
    });

    async function performRealAIAnalysis() {
        try {
            statusText.textContent = "Finalizing Legal Engine alignment...";
            const formData = new FormData();
            formData.append('narrative', currentData.narrative);
            formData.append('region', currentData.region);
            formData.append('category', currentData.category);
            selectedFiles.forEach(file => formData.append('files', file));

            const response = await fetch('http://localhost:5000/api/analyze', { method: 'POST', body: formData });
            if (!response.ok) throw new Error("Backend unavailable");

            const aiResults = await response.json();
            completeAnalysis(aiResults);
        } catch (error) {
            console.error("AI Analysis Failed:", error);
            statusText.textContent = "Analysis failed. Reverting to basic scan...";
            completeAnalysis({
                riskLevel: "Manual Check Required",
                understanding: "The AI Engine is currently offline or busy. We recommend manual consultation for this case.",
                sections: ["Consult IPC General Provisions"],
                nextSteps: ["Retry analysis later", "Check backend server (start-backend.bat)"]
            });
        }
    }

    async function completeAnalysis(results) {
        currentData.title = currentData.narrative.substring(0, 30) + "...";
        currentData.results = results;

        // 1. Temporary local cache for results page
        localStorage.setItem('justify_current_results', JSON.stringify(results));
        localStorage.setItem('justify_latest_case', JSON.stringify(currentData));

        // 2. Critical Cloud Sync
        if (window.fbAuth && window.fbAuth.auth.currentUser) {
            const { db, collection, addDoc } = window.fbAuth;
            const casesRef = collection(db, "users", window.fbAuth.auth.currentUser.uid, "cases");
            try {
                console.log("Firestore: Saving to cloud...");
                await addDoc(casesRef, currentData);
                localStorage.removeItem('justify_cases'); // Clear mock shadow
            } catch (err) {
                console.error("Firestore Error:", err);
                alert("Cloud Sync Failed: " + (err.message || "Unknown").substring(0, 50) + "... Data saved locally only.");
            }
        }

        window.location.href = 'results.html';
    }
});
