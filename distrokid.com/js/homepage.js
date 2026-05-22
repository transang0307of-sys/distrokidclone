document.addEventListener("DOMContentLoaded", function() {

    // Add functionality to accordion elements
    document.querySelectorAll('.landingPageAccordion').forEach((accordion) => {

        accordion.addEventListener("click", function() {

            // Toggle between hiding and showing the active panel
            var panel = accordion.nextElementSibling;
            var chevron = accordion.querySelector('.landingPageAccordion-chevron');

            chevron.classList.toggle("down");
            panel.style.display = panel.style.display === "block" ? "none" : "block";
            
        });

    });

    // Update Sign In button functionality
    document.querySelectorAll("[data-signin='']").forEach((elem) => {

        // Replace onclick redirects with functions
        elem.onclick = openSignIn;
        elem.onkeydown = openSignInAria;
        elem.dataset.signin = "initialized";

    });

});

