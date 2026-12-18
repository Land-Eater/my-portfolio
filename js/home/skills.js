async function loadSkills() {
    const panel = document.querySelector("#skills");
    const database = panel.querySelector(".skills-database");
    const options = panel.querySelector(".skill-options");
    const details = panel.querySelector(".skill-records");
    const count = panel.querySelector(".skill-count");
    const selection = panel.querySelector(".skill-selection");
    const message = panel.querySelector("[data-skill-message]");
    const status = panel.querySelector("[data-skill-status]");
    const position = panel.querySelector(".skill-position");
    const optionTemplate = panel.querySelector("#skill-option-template");
    const recordTemplate = panel.querySelector("#skill-record-template");
    const today = new Date();

    function formatRecordNumber(number) {
        return String(number).padStart(2, "0");
    }

    function createRecord(skill, index) {
        const item = optionTemplate.content.firstElementChild.cloneNode(true);
        const article = recordTemplate.content.firstElementChild.cloneNode(true);
        const button = item.querySelector("button");
        const category = article.querySelector(".skill-category");
        const monthLabel = skill.start.replace("-", ".");
        const [year, month] = skill.start.split("-").map(Number);
        const months = Math.max(0, (today.getFullYear() - year) * 12 + today.getMonth() + 1 - month);

        article.id = `skill-record-${index + 1}`;
        button.setAttribute("aria-controls", article.id);
        item.querySelector(".skill-option-name").textContent = skill.name;
        item.querySelector(".skill-badge").hidden = skill.featured !== true;
        article.querySelector(".skill-name").textContent = skill.name;
        article.querySelector("[data-skill-experience]").textContent = skill.experience;
        article.querySelector(".skill-duration").textContent = `（${Math.floor(months / 12)}年${months % 12}ヶ月）`;

        if (skill.category) {
            category.textContent = skill.category;
            category.hidden = false;
        }

        for (const time of [item.querySelector("time"), article.querySelector("time")]) {
            time.dateTime = skill.start;
            time.textContent = monthLabel;
        }

        return { name: skill.name, item, article, button };
    }

    message.textContent = "スキル一覧を読み込み中…";
    message.hidden = false;

    let records;
    try {
        const skills = await fetchPortfolioData("data/skills.json");
        records = skills.map(createRecord);
    } catch (error) {
        message.textContent = "スキル一覧を読み込めませんでした。ページを再読み込みしてください。";
        console.error("data/skills.json の読み込みに失敗しました。", error);
        return;
    }

    if (records.length === 0) {
        message.textContent = "掲載中のスキルはありません。";
        return;
    }

    function selectSkill(index) {
        records.forEach(({ article, button }, recordIndex) => {
            const selected = recordIndex === index;
            article.hidden = !selected;
            button.setAttribute("aria-pressed", String(selected));
        });
        selection.textContent = `Selected record / ${formatRecordNumber(index + 1)}`;
        position.querySelector(".is-selected")?.classList.remove("is-selected");
        position.children[index].classList.add("is-selected");
    }

    records.forEach(({ button, name }, index) => {
        button.addEventListener("click", () => {
            selectSkill(index);
            status.textContent = `${name}の詳細を表示しました。`;
        });
    });

    options.addEventListener("keydown", (event) => {
        const index = records.findIndex(({ button }) => button === event.target);
        if (index < 0) return;

        const last = records.length - 1;
        const targets = {
            ArrowUp: Math.max(0, index - 1),
            ArrowDown: Math.min(last, index + 1),
            Home: 0,
            End: last,
        };
        if (!Object.hasOwn(targets, event.key)) return;

        event.preventDefault();
        const { button } = records[targets[event.key]];
        button.focus();
        button.click();
    });

    count.textContent = `${formatRecordNumber(records.length)} records`;
    database.style.setProperty("--skill-count", records.length);
    for (const [index, record] of records.entries()) {
        record.item.style.setProperty("--skill-index", index);
        position.append(document.createElement("span"));
    }
    selectSkill(0);
    options.append(...records.map(({ item }) => item));
    details.append(...records.map(({ article }) => article));
    count.hidden = false;
    database.hidden = false;
    message.hidden = true;
}

loadSkills();
