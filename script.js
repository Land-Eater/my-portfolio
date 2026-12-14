console.log("script.js loaded");

function getExperience(startYear, startMonth) {
    const today = new Date();

    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;

    const totalMonths =
        (currentYear - startYear) * 12 + (currentMonth - startMonth);

    const years = Math.floor(totalMonths / 12);
    const months = totalMonths % 12;

    return `${years}年${months}ヶ月`;
}

function setExperience(element)
{
    const startDate = element.dataset.startDate;

    if (!startDate)return;

    const [year , month] = startDate.split("-").map(Number);


    //element.textContent = `(${getExperience(startDate)})`;
    element.textContent = `使用期間: ${year} 年 ${month} 月 ~ 現在 (${getExperience(year,month)})`
}

const experienceElements =
    document.querySelectorAll(".experience");

experienceElements.forEach((element) => {
    setExperience(element);
});
