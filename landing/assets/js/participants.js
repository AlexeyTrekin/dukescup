// Fills the participant tables from the public Google Sheet.
// Each nomination is one sheet. Rows 3 and below hold Name, Club, Status.
(function () {
  "use strict";

  // Only these statuses are public. Other rows (withdrawn, declined,
  // "No applications yet") are skipped.
  const LABELS = { applied: "Applied", confirmed: "Confirmed", waitlist: "Waitlist" };

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') {
          field += '"';
          i++;
        } else if (c === '"') {
          quoted = false;
        } else {
          field += c;
        }
      } else if (c === '"') {
        quoted = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (c !== "\r") {
        field += c;
      }
    }
    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  function sheetUrl(sheet, gid) {
    return (
      "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(sheet) +
      "/gviz/tq?tqx=out:csv&headers=0&range=A3:C&gid=" + encodeURIComponent(gid)
    );
  }

  function toPeople(rows) {
    const people = rows
      .map((r) => ({
        name: (r[0] || "").trim(),
        club: (r[1] || "").trim(),
        status: (r[2] || "").trim().toLowerCase(),
      }))
      .filter((p) => p.name && Object.hasOwn(LABELS, p.status));
    // The waitlist goes after the others. The sheet order stays inside each group.
    return people
      .filter((p) => p.status !== "waitlist")
      .concat(people.filter((p) => p.status === "waitlist"));
  }

  function cell(tr, text) {
    const td = document.createElement("td");
    td.textContent = text;
    tr.appendChild(td);
    return td;
  }

  function render(section, people) {
    const count = section.querySelector(".nomination-count");
    const table = section.querySelector(".nomination-table");
    const tbody = table.querySelector("tbody");
    const places = Number(section.dataset.places) || 0;
    const waitlist = people.filter((p) => p.status === "waitlist").length;
    const entered = people.length - waitlist;

    if (people.length === 0) {
      count.textContent = "No applications yet." + (places ? " " + places + " places." : "");
      return;
    }

    let text = entered + (places ? " / " + places + " places" : " participants");
    if (waitlist > 0) {
      text += ", " + waitlist + " on the waitlist";
    }
    count.textContent = text;

    tbody.replaceChildren();
    people.forEach((p, i) => {
      const tr = document.createElement("tr");
      cell(tr, String(i + 1));
      cell(tr, p.name);
      cell(tr, p.club);
      const badge = document.createElement("span");
      badge.className = "status status-" + p.status;
      badge.textContent = LABELS[p.status];
      cell(tr, "").appendChild(badge);
      tbody.appendChild(tr);
    });
    table.hidden = false;
  }

  async function load(sheet, section) {
    const count = section.querySelector(".nomination-count");
    try {
      const response = await fetch(sheetUrl(sheet, section.dataset.gid));
      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }
      render(section, toPeople(parseCsv(await response.text())));
    } catch (err) {
      console.error("participants:", section.dataset.gid, err);
      count.textContent = "Could not load the list. Please try again later.";
    }
  }

  document.querySelectorAll(".participants").forEach((root) => {
    root.querySelectorAll(".nomination").forEach((section) => load(root.dataset.sheet, section));
  });
})();
