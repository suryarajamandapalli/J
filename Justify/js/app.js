document.addEventListener('DOMContentLoaded', () => {
    const preloader = document.getElementById('preloader');
    const mainContent = document.getElementById('main-content');

    // Simulate Loading Progress
    const progressFill = document.querySelector('.progress-fill');
    let progress = 0;
    const interval = setInterval(() => {
        progress += Math.random() * 30;
        if (progress > 100) {
            progress = 100;
            clearInterval(interval);

            // Transition out preloader
            setTimeout(() => {
                preloader.style.opacity = '0';
                setTimeout(() => {
                    preloader.style.display = 'none';

                    const existingLang = localStorage.getItem('justify_lang');
                    const langScreen = document.getElementById('language-screen');

                    if (!existingLang && langScreen) {
                        langScreen.classList.add('visible');
                        langScreen.style.display = 'flex';
                    } else {
                        showMainContent();
                    }
                }, 800);
            }, 500);
        }
        if (progressFill) progressFill.style.width = `${progress}%`;
    }, 200);

    function showMainContent() {
        if (mainContent) {
            mainContent.style.display = 'block';
            setTimeout(() => {
                mainContent.style.transition = 'opacity 1s cubic-bezier(0.16, 1, 0.3, 1)';
                mainContent.style.opacity = '1';
                animateHero();
            }, 50);
        }
    }

    // Global listener for language selection from the screen
    window.addEventListener('languageFirstSet', () => {
        const langScreen = document.getElementById('language-screen');
        if (langScreen) {
            langScreen.style.opacity = '0';
            setTimeout(() => {
                langScreen.style.display = 'none';
                showMainContent();
            }, 500);
        }
    });

    function animateHero() {
        const heroItems = document.querySelectorAll('.hero > *');
        heroItems.forEach((item, index) => {
            item.style.opacity = '0';
            item.style.transform = 'translateY(20px)';
            item.style.transition = `all 0.8s cubic-bezier(0.16, 1, 0.3, 1) ${index * 0.15}s`;

            setTimeout(() => {
                item.style.opacity = '1';
                item.style.transform = 'translateY(0)';
            }, 100);
        });
    }
});
