/* ==========================================================
                STICKY NAVBAR
========================================================== */
const header = document.querySelector("header");
window.addEventListener("scroll", () => {
    if(window.scrollY > 50){
        header.style.background = "rgba(8,17,31,0.98)";
        header.style.boxShadow = "0 10px 25px rgba(0,0,0,.3)";
    }
    else{
        header.style.background = "rgba(8,17,31,.90)";
        header.style.boxShadow = "none";
    }
});
/* ==========================================================
                SMOOTH SCROLL
========================================================== */
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener("click", function(e){
        e.preventDefault();
        const target = document.querySelector(this.getAttribute("href"));
        if(target){
            target.scrollIntoView({
                behavior:"smooth"
            });
        }
    });
});
/* ==========================================================
            ACTIVE NAVIGATION LINK
========================================================== */
const sections = document.querySelectorAll("section");
const navLinks = document.querySelectorAll(".nav-menu a");
window.addEventListener("scroll",()=>{
    let current="";
    sections.forEach(section=>{
        const sectionTop = section.offsetTop-120;
        if(window.scrollY>=sectionTop){
            current=section.getAttribute("id");
        }
    });
    navLinks.forEach(link=>{
        link.classList.remove("active");
        if(link.getAttribute("href")==="#"+current){
            link.classList.add("active");
        }
    });
});
/* ==========================================================
                ANIMATED COUNTERS
========================================================== */
const counters = document.querySelectorAll(".stat-box h2, .stats-card h2");
const speed = 80;
const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const counter = entry.target;
            const text = counter.innerText;
            const number = parseFloat(text.replace(/[^0-9.]/g, ""));
            let current = 0;
            const increment = number / speed;
            const timer = setInterval(() => {
                current += increment;
                if (current >= number) {
                    clearInterval(timer);
                    counter.innerText = text;
                } else {
                    if (text.includes("%")) {
                        counter.innerText = current.toFixed(1) + "%";
                    }
                    else if (text.includes("K+")) {
                        counter.innerText = current.toFixed(0) + "K+";
                    }
                    else if (text.includes("Sec")) {
                        counter.innerText = current.toFixed(0) + " Sec";
                    }
                    else {
                        counter.innerText = Math.floor(current);
                    }
                }
            },20);
            counterObserver.unobserve(counter);
        }
    });
});
counters.forEach(counter=>{
    counterObserver.observe(counter);
});
/* ==========================================================
                SCROLL REVEAL ANIMATION
========================================================== */
const revealElements = document.querySelectorAll(
".service-card, .workflow-card, .company-card, .stats-card, .testimonial-card, .feature-item"
);
const revealObserver = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
        if(entry.isIntersecting){
            entry.target.style.opacity="1";
            entry.target.style.transform="translateY(0)";
        }
    });
},{threshold:0.2});
revealElements.forEach(item=>{
    item.style.opacity="0";
    item.style.transform="translateY(50px)";
    item.style.transition="all .8s ease";
    revealObserver.observe(item);
});
/* ==========================================================
                    FAQ ACCORDION
========================================================== */
const faqItems = document.querySelectorAll(".faq-item");
faqItems.forEach(item=>{
    const answer = item.querySelector("p");
    answer.style.display="none";
    item.addEventListener("click",()=>{
        const opened = answer.style.display==="block";
        faqItems.forEach(i=>{
            i.querySelector("p").style.display="none";
        });
        answer.style.display = opened ? "none" : "block";
    });
});
/* ==========================================================
                    BUTTON RIPPLE EFFECT
========================================================== */
const buttons=document.querySelectorAll(
".primary-btn,.secondary-btn,.signup-btn,.login-btn"
);
buttons.forEach(button=>{
    button.addEventListener("click",function(e){
        const circle=document.createElement("span");
        const diameter=Math.max(this.clientWidth,this.clientHeight);
        const radius=diameter/2;
        circle.style.width=circle.style.height=diameter+"px";
        circle.style.left=e.clientX-this.getBoundingClientRect().left-radius+"px";
        circle.style.top=e.clientY-this.getBoundingClientRect().top-radius+"px";
        circle.classList.add("ripple");
        const ripple=this.getElementsByClassName("ripple")[0];
        if(ripple){
            ripple.remove();
        }
        this.appendChild(circle);
    });
});
/* ==========================================================
                IMAGE HOVER EFFECT
========================================================== */
const images=document.querySelectorAll(
".analysis-card img,.feature-image img,.dashboard-card img,.demo-right img"
);
images.forEach(img=>{
    img.addEventListener("mouseenter",()=>{
        img.style.transform="scale(1.05)";
        img.style.transition=".4s";
    });
    img.addEventListener("mouseleave",()=>{
        img.style.transform="scale(1)";
    });
});