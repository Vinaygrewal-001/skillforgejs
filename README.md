<div align="center">

# SkillForgeJS

**A lightweight, multi-role web-based learning & skill management portal built with pure HTML, CSS, and JavaScript.**

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](LICENSE)

</div>

---

## Overview

**SkillForgeJS** is a zero-dependency, frontend-first web application designed to streamline academic and skill-development workflows across an institution. It separates functionality into four dedicated role-based portals—**Super Admin**, **Admin**, **Teacher**, and **Student**—backed by a unified login entry point and shared styling and scripting layers.

---

## Key Features

- **Multi-Role Architecture:** Dedicated, isolated modules for four distinct user roles to keep navigation and permissions clear.
- **Unified Authentication Entry:** Centralized `login.html` flow directing users to their respective dashboards.
- **Custom Error Handling:** Includes a branded `404.html` page for invalid or missing routes.
- **Zero Dependencies:** Built entirely with vanilla HTML5, CSS3, and JavaScript—no Node.js, bundlers, or external build tools required.
- **Fast & Lightweight:** Instant local loading and easy static deployment on platforms like GitHub Pages, Vercel, or Netlify.

---

## User Roles & Modules

| Role | Directory | Description |
| :--- | :--- | :--- |
| **Super Admin** | `/superadmin` | Top-level system oversight, institutional configuration, and admin management. |
| **Admin** | `/admin` | Day-to-day platform administration, user management, and operational controls. |
| **Teacher** | `/teacher` | Course management, content delivery, and student progress tracking. |
| **Student** | `/student` | Learning dashboard, skill access, and personal progress view. |

---

## Project Structure

```text
skillforgejs/
├── admin/          # Admin dashboard and management views
├── student/        # Student portal and learning pages
├── superadmin/     # Super Admin oversight and controls
├── teacher/        # Teacher workspace and class management
├── 404.html        # Custom 404 error page
├── index.html      # Main landing page
├── login.html      # Unified login page
├── script.js       # Shared client-side JavaScript logic
└── style.css       # Shared global stylesheet
```

---

## Getting Started

### Prerequisites

- A modern web browser (Chrome, Edge, Firefox, etc.)
- *(Optional)* [Visual Studio Code](https://code.visualstudio.com/) with the **Live Server** extension, or Python 3 for running a local HTTP server.

### Installation & Local Setup

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/Vinaygrewal-001/skillforgejs.git](https://github.com/Vinaygrewal-001/skillforgejs.git)
   ```

2. **Navigate into the project directory:**
   ```bash
   cd skillforgejs
   ```

3. **Run the project locally:**
   - **Option 1 (VS Code Live Server — Recommended):**  
     Open the folder in VS Code, right-click `index.html`, and select **Open with Live Server**.
   - **Option 2 (Python HTTP Server):**  
     ```bash
     python3 -m http.server 8000
     ```
     Open your browser and go to `http://localhost:8000`.
   - **Option 3 (Direct Open):**  
     Double-click `index.html` to launch it directly in your browser.

---

## Deployment

Since **SkillForgeJS** is a static web application, it can be deployed in seconds using:

- **GitHub Pages:** Go to **Settings → Pages**, select the `main` branch and `/ (root)` folder, and click **Save**.
- **Vercel / Netlify:** Connect the GitHub repository and deploy with default settings (no build command required).

---

## Roadmap

- [ ] Backend API integration & persistent database storage
- [ ] JWT / session-based authentication
- [ ] Enhanced analytics and reporting dashboards
- [ ] Mobile-responsive UI refinements across all role portals

---

## Contributing

Contributions are welcome! To contribute:

1. Fork the repository.
2. Create a new branch (`git checkout -b feature/your-feature-name`).
3. Commit your changes (`git commit -m "Add your feature description"`).
4. Push to your branch (`git push origin feature/your-feature-name`).
5. Open a Pull Request.

---

## License

This project is open source and available under the [MIT License](LICENSE).

---

<div align="center">
  Developed with ❤️ using HTML, CSS, and JavaScript
</div>
