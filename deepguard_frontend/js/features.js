/* ==========================================================
                    DEEPGUARD FEATURES
========================================================== */
const mobileMenuBtn =
    document.getElementById("mobileMenuBtn");
const navbar =
    document.querySelector(".navbar");
/* ==========================================================
                    MOBILE MENU
========================================================== */
if(mobileMenuBtn){
    mobileMenuBtn.addEventListener(
        "click",
        function(){
            navbar.classList.toggle("mobile-open");
            const icon =
                mobileMenuBtn.querySelector("i");
            if(
                navbar.classList.contains("mobile-open")
            ){
                icon.classList.remove("fa-bars");
                icon.classList.add("fa-xmark");
            }
            else{
                icon.classList.remove("fa-xmark");
                icon.classList.add("fa-bars");
            }
        }
    );
}
/* ==========================================================
                    FEATURE CARD ANIMATION
========================================================== */
const featureCards =
    document.querySelectorAll(".feature-card");
const observer =
    new IntersectionObserver(
        function(entries){
            entries.forEach(function(entry){
                if(entry.isIntersecting){
                    entry.target.style.opacity = "1";
                    entry.target.style.transform =
                        "translateY(0)";
                }
            });
        },
        {
            threshold:0.15
        }
    );
featureCards.forEach(function(card){
    card.style.opacity = "0";
    card.style.transform = "translateY(25px)";
    card.style.transition =
        "opacity .6s ease, transform .6s ease";
    observer.observe(card);
});