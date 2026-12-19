/* ==========================================================
                    DEEPGUARD AI DEMO
========================================================== */
/* ==========================================================
                    ELEMENTS
========================================================== */
const imageInput =
    document.getElementById("imageInput");
const browseBtn =
    document.getElementById("browseBtn");
const dropZone =
    document.getElementById("dropZone");
const previewArea =
    document.getElementById("previewArea");
const previewImage =
    document.getElementById("previewImage");
const fileName =
    document.getElementById("fileName");
const fileSize =
    document.getElementById("fileSize");
const removeBtn =
    document.getElementById("removeBtn");
const analyzeBtn =
    document.getElementById("analyzeBtn");
const analysisWaiting =
    document.getElementById("analysisWaiting");
const analysisLoading =
    document.getElementById("analysisLoading");
const analysisResult =
    document.getElementById("analysisResult");
const progressBar =
    document.getElementById("progressBar");
const progressValue =
    document.getElementById("progressValue");
const loadingText =
    document.getElementById("loadingText");
const resetBtn =
    document.getElementById("resetBtn");
const resultFormat =
    document.getElementById("resultFormat");
const mobileMenuBtn =
    document.getElementById("mobileMenuBtn");
const navbar =
    document.querySelector(".navbar");
let selectedFile = null;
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
                    BROWSE BUTTON
========================================================== */
browseBtn.addEventListener(
    "click",
    function(){
        imageInput.click();
    }
);
/* ==========================================================
                    FILE SELECT
========================================================== */
imageInput.addEventListener(
    "change",
    function(event){
        const file =
            event.target.files[0];
        if(file){
            handleFile(file);
        }
    }
);
/* ==========================================================
                    HANDLE FILE
========================================================== */
function handleFile(file){
    if(!file.type.startsWith("image/")){
        alert("Please select a valid image file.");
        return;
    }
    selectedFile = file;
    const reader =
        new FileReader();
    reader.onload =
        function(event){
            previewImage.src =
                event.target.result;
            previewArea.classList.add("show");
            dropZone.style.display =
                "none";
            fileName.textContent =
                file.name;
            fileSize.textContent =
                formatFileSize(file.size);
            updateFormat(file);
        };
    reader.readAsDataURL(file);
}
/* ==========================================================
                    FILE SIZE
========================================================== */
function formatFileSize(bytes){
    if(bytes === 0){
        return "0 KB";
    }
    const kb =
        bytes / 1024;
    if(kb < 1024){
        return kb.toFixed(1) + " KB";
    }
    return (
        kb / 1024
    ).toFixed(2) + " MB";
}
/* ==========================================================
                    FILE FORMAT
========================================================== */
function updateFormat(file){
    const extension =
        file.name
        .split(".")
        .pop()
        .toUpperCase();
    resultFormat.textContent =
        extension;
}
/* ==========================================================
                    DRAG ENTER
========================================================== */
dropZone.addEventListener(
    "dragenter",
    function(event){
        event.preventDefault();
        dropZone.classList.add(
            "dragover"
        );
    }
);
/* ==========================================================
                    DRAG OVER
========================================================== */
dropZone.addEventListener(
    "dragover",
    function(event){
        event.preventDefault();
    }
);
/* ==========================================================
                    DRAG LEAVE
========================================================== */
dropZone.addEventListener(
    "dragleave",
    function(){
        dropZone.classList.remove(
            "dragover"
        );
    }
);
/* ==========================================================
                    DROP
========================================================== */
dropZone.addEventListener(
    "drop",
    function(event){
        event.preventDefault();
        dropZone.classList.remove(
            "dragover"
        );
        const file =
            event.dataTransfer.files[0];
        if(file){
            handleFile(file);
        }
    }
);
/* ==========================================================
                    REMOVE IMAGE
========================================================== */
removeBtn.addEventListener(
    "click",
    resetDemo
);
/* ==========================================================
                    ANALYZE
========================================================== */
analyzeBtn.addEventListener(
    "click",
    startAnalysis
);
/* ==========================================================
                    START ANALYSIS
========================================================== */
function startAnalysis(){
    if(!selectedFile){
        alert("Please select an image first.");
        return;
    }
    analysisWaiting.style.display =
        "none";
    analysisResult.classList.remove(
        "show"
    );
    analysisLoading.classList.add(
        "show"
    );
    progressBar.style.width =
        "0%";
    progressValue.textContent =
        "0%";
    const messages = [
        "Initializing verification pipeline",
        "Checking image structure",
        "Analyzing visual patterns",
        "Checking manipulation indicators",
        "Evaluating authenticity",
        "Generating verification report"
    ];
    let progress = 0;
    let messageIndex = 0;
    const interval =
        setInterval(function(){
            progress += Math.floor(
                Math.random() * 8
            ) + 4;
            if(progress >= 100){
                progress = 100;
            }
            progressBar.style.width =
                progress + "%";
            progressValue.textContent =
                progress + "%";
            if(
                progress > 15 &&
                messageIndex === 0
            ){
                loadingText.textContent =
                    messages[1];
                messageIndex++;
            }
            if(
                progress > 35 &&
                messageIndex === 1
            ){
                loadingText.textContent =
                    messages[2];
                messageIndex++;
            }
            if(
                progress > 55 &&
                messageIndex === 2
            ){
                loadingText.textContent =
                    messages[3];
                messageIndex++;
            }
            if(
                progress > 75 &&
                messageIndex === 3
            ){
                loadingText.textContent =
                    messages[4];
                messageIndex++;
            }
            if(
                progress > 90 &&
                messageIndex === 4
            ){
                loadingText.textContent =
                    messages[5];
                messageIndex++;
            }
            if(progress >= 100){
                clearInterval(interval);
                setTimeout(
                    showResult,
                    500
                );
            }
        }, 250);
}
/* ==========================================================
                    SHOW RESULT
========================================================== */
function showResult(){
    analysisLoading.classList.remove(
        "show"
    );
    analysisResult.classList.add(
        "show"
    );
    analysisResult.scrollIntoView({
        behavior:"smooth",
        block:"center"
    });
}
/* ==========================================================
                    RESET
========================================================== */
function resetDemo(){
    selectedFile = null;
    imageInput.value = "";
    previewImage.src = "";
    previewArea.classList.remove(
        "show"
    );
    dropZone.style.display =
        "flex";
    analysisLoading.classList.remove(
        "show"
    );
    analysisResult.classList.remove(
        "show"
    );
    analysisWaiting.style.display =
        "flex";
    progressBar.style.width =
        "0%";
    progressValue.textContent =
        "0%";
    loadingText.textContent =
        "Initializing verification pipeline";
    window.scrollTo({
        top:0,
        behavior:"smooth"
    });
}
/* ==========================================================
                    INITIAL STATE
========================================================== */
analysisResult.classList.remove(
    "show"
);
analysisLoading.classList.remove(
    "show"
);
analysisWaiting.style.display =
    "flex";