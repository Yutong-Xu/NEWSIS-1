# New SIS | Course Registration Prototype

**The Chinese University of Hong Kong, Shenzhen · CSC4130 / CSC3160 Final Project · Undergraduate Team 2**

[Open New SIS](https://yutong-xu.github.io/NEWSIS-1/) · [Try the registration recovery demo](#try-the-registration-recovery-demo) · [View the source code](https://github.com/Yutong-Xu/NEWSIS-1)

New SIS helps undergraduates build a weekly timetable, compare backup plans and respond when a class fills up. **All registrations are simulated.** The prototype uses sample Fall 2026 data and cannot reserve seats or change university records.

## 1. Access and Setup

### Open the hosted application

Visit **[New SIS on GitHub Pages](https://yutong-xu.github.io/NEWSIS-1/)**. No installation, university account or password is required.

> **Access from mainland China**
>
> Depending on your network, you may need a VPN to access the GitHub Pages demo.

On your first visit, choose how to begin.

| Starting option | What opens |
| --- | --- |
| **Enter workspace** | A partially completed workspace for Yuqing LIN, a third-year computer science student. Choose this for a quick demonstration. |
| **Start fresh** | An empty plan and a guided tour. Choose this to experience the process from the beginning. |

The interface opens in English by default. Use **中文 / English** in the top bar to switch languages. The browser remembers your choice.

Returning visitors go directly to their workspace. Open the student profile at the bottom of the sidebar to change profiles. Plans, candidates and registration results are saved locally for each profile. They do not sync across devices, and clearing site data removes them.

### Run locally (optional)

Install Git, Node.js 24 and pnpm. The project specifies pnpm 12.3.4. If pnpm is missing, run `npm install --global pnpm@12.3.4` and reopen your terminal.

```sh
git clone https://github.com/Yutong-Xu/NEWSIS-1.git
cd NEWSIS-1
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) or the address printed in the terminal. No database or API keys are required. The local and hosted versions keep separate browser data.

## 2. Target Device

New SIS is designed for a **laptop or desktop computer** with a modern browser, keyboard and mouse or trackpad. Use a full-width window in landscape orientation to see candidate courses alongside the weekly timetable.

On a smaller screen, select **Hide candidates** to give the timetable more space. You can use the up and down arrows to reorder courses without dragging.

## 3. Context of Use

CUHK-Shenzhen undergraduates use New SIS at three points in the registration process.

| When | Student goal | How New SIS helps |
| --- | --- | --- |
| Before registration | Find courses that meet degree requirements and fit a weekly schedule. | Compare instructors, meeting times, eligibility and seat availability across several plans. |
| During registration | Keep a preferred course when its first lecture section fills up. | Check alternative sections and backup plans while retaining successful registrations. |
| After registration | Understand how schedule changes affect degree progress. | Review enrolled courses, change sections or drop a course, then check remaining credits by requirement. |

The sample term has an **18-credit limit**. Regular simulated registration uses the device clock and runs from September 1, 2026 through January 15, 2027 (UTC+8). The recovery demo below works outside this window.

## 4. Operating Instructions

### Try the registration recovery demo

This exercise leaves your saved plans unchanged.

1. Open **Registration** in the sidebar and select **Start demo**.
2. Select **Register Plan A**. Four courses succeed, but **CSC4130 L01** fills up.
3. Select **Register CSC4130 L02**. The timetable moves CSC4130 to Tuesday and Thursday, 12:00–13:20. The other four courses stay registered.
4. Select **Replay demo** to try Plan B, the highest-priority available backup or a course of your choice. Select **Exit demo** to return to your workspace.

CSC4130 L02 exists only in this exercise. To compare sections in the regular catalog, try DDA2081.

### Build and compare your own plans

1. **Find a course.** Open **Explore courses** and search for `DDA2081`. Select **View details** to compare lecture sections (LEC), instructors, meeting times and available seats.
2. **Save alternatives.** Add the course to **Candidate courses**. On the L02 card, select **Choose TUT**, check tutorials T01 and T02, then select **Save**. Both times should appear below the button.
3. **Compare schedules.** Use **Add to Plan** to put L02 with T01 in Plan A and L02 with T02 in Plan B. Create a second plan if needed. In **My course plans**, select **Compare plans** to see how the two tutorial times affect your week. You can keep up to five plans.
4. **Refine a plan.** Select a class in the timetable to see its details. Expand **Courses** to remove a class, or scroll below the timetable to **Course priority** and reorder your preferences. A course added directly to a plan is also saved in Candidates.
5. **Check and submit.** Select **Pre-registration check**. Resolve any time conflicts, eligibility issues or excess credits. Select **Continue to registration**, confirm the active plan and submit it. Review each result. A waitlist place does not guarantee a seat.
6. **Review the outcome.** Open **Add / Drop** to inspect registrations or change a section. Open **Degree Progress** to compare completed, enrolled and planned credits with the remaining requirements.

> **Upload previews.** **Upload course list** in Explore courses and **Upload academic records** in Degree Progress explain proposed imports. Both buttons open a description only. They do not read files, upload documents or change your data.
