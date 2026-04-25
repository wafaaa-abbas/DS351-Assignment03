let data = [];
let currentGroup = "Region";
let currentSort = "Profit";
let selectedValue = null;

const tooltip = d3.select("#tooltip");

const money = d3.format("$,.0f");
const percent = d3.format(".1%");

const COLORS = {
  navy: "#1D3557",
  blue: "#457B9D",
  teal: "#2A9D8F",
  gold: "#E9C46A",
  coral: "#E76F51",
  lightGrey: "#E5E7EB"
};

const stateNameToId = {
  Alabama: "01", Alaska: "02", Arizona: "04", Arkansas: "05", California: "06",
  Colorado: "08", Connecticut: "09", Delaware: "10", "District of Columbia": "11",
  Florida: "12", Georgia: "13", Idaho: "16", Illinois: "17", Indiana: "18",
  Iowa: "19", Kansas: "20", Kentucky: "21", Louisiana: "22", Maine: "23",
  Maryland: "24", Massachusetts: "25", Michigan: "26", Minnesota: "27",
  Mississippi: "28", Missouri: "29", Montana: "30", Nebraska: "31",
  Nevada: "32", "New Hampshire": "33", "New Jersey": "34", "New Mexico": "35",
  "New York": "36", "North Carolina": "37", "North Dakota": "38", Ohio: "39",
  Oklahoma: "40", Oregon: "41", Pennsylvania: "42", "Rhode Island": "44",
  "South Carolina": "45", "South Dakota": "46", Tennessee: "47", Texas: "48",
  Utah: "49", Vermont: "50", Virginia: "51", Washington: "53",
  "West Virginia": "54", Wisconsin: "55", Wyoming: "56"
};

let usMap = null;

Promise.all([
  d3.csv("superstore.csv"),
  d3.json("https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json")
]).then(([raw, mapData]) => {
  usMap = mapData;

  data = raw.map(d => ({
    ...d,
    Sales: +d.Sales,
    Profit: +d.Profit,
    Discount: +d.Discount,
    Quantity: +d.Quantity,
    OrderDate: new Date(d["Order Date"]),
    Year: new Date(d["Order Date"]).getFullYear()
  }));

  populateFilters();
  updateDashboard();
});

function populateFilters() {
  fillDropdown("#yearFilter", [...new Set(data.map(d => d.Year))].sort());
  fillDropdown("#segmentFilter", [...new Set(data.map(d => d.Segment))].sort());
  fillDropdown("#categoryFilter", [...new Set(data.map(d => d.Category))].sort());
  fillDropdown("#regionFilter", [...new Set(data.map(d => d.Region))].sort());

  d3.selectAll("select").on("change", () => {
    selectedValue = null;
    updateDashboard();
  });

  d3.select("#resetBtn").on("click", () => {
    d3.selectAll("select").property("value", "All");
    selectedValue = null;
    updateDashboard();
  });

  d3.select("#groupRegion").on("click", () => {
    currentGroup = "Region";
    selectedValue = null;
    updateDashboard();
  });

  d3.select("#groupCategory").on("click", () => {
    currentGroup = "Category";
    selectedValue = null;
    updateDashboard();
  });

  d3.select("#groupSubCategory").on("click", () => {
    currentGroup = "Sub-Category";
    selectedValue = null;
    updateDashboard();
  });

  d3.select("#sortSales").on("click", () => {
    currentSort = "Sales";
    updateDashboard();
  });

  d3.select("#sortProfit").on("click", () => {
    currentSort = "Profit";
    updateDashboard();
  });
}

function fillDropdown(id, values) {
  const select = d3.select(id);

  values.forEach(v => {
    select.append("option")
      .attr("value", v)
      .text(v);
  });
}

function getFilteredData() {
  const year = d3.select("#yearFilter").property("value");
  const segment = d3.select("#segmentFilter").property("value");
  const category = d3.select("#categoryFilter").property("value");
  const region = d3.select("#regionFilter").property("value");

  return data.filter(d =>
    (year === "All" || d.Year == year) &&
    (segment === "All" || d.Segment === segment) &&
    (category === "All" || d.Category === category) &&
    (region === "All" || d.Region === region) &&
    (selectedValue === null || d[currentGroup] === selectedValue)
  );
}

function updateDashboard() {
  const filtered = getFilteredData();

  updateKPIs(filtered);
  drawBarChart(filtered);
  drawScatterPlot(filtered);
  drawMap(filtered);
  drawTreemap(filtered);
  drawLineChart(filtered);
  updateInsights(filtered);
}

function updateKPIs(dataset) {
  const totalSales = d3.sum(dataset, d => d.Sales);
  const totalProfit = d3.sum(dataset, d => d.Profit);
  const totalOrders = new Set(dataset.map(d => d["Order ID"])).size;
  const avgDiscount = d3.mean(dataset, d => d.Discount) || 0;

  d3.select("#totalSales").text(money(totalSales));
  d3.select("#totalProfit").text(money(totalProfit));
  d3.select("#totalOrders").text(totalOrders.toLocaleString());
  d3.select("#avgDiscount").text(percent(avgDiscount));
}

function drawBarChart(dataset) {
  const svg = d3.select("#barChart");
  svg.selectAll("*").remove();

  const width = svg.node().clientWidth;
  const height = 390;
  const margin = { top: 25, right: 25, bottom: 90, left: 85 };

  let grouped = Array.from(
    d3.rollup(
      dataset,
      v => ({
        Sales: d3.sum(v, d => d.Sales),
        Profit: d3.sum(v, d => d.Profit)
      }),
      d => d[currentGroup]
    ),
    ([key, value]) => ({ key, ...value })
  );

  grouped.sort((a, b) => d3.descending(a[currentSort], b[currentSort]));

  const x = d3.scaleBand()
    .domain(grouped.map(d => d.key))
    .range([margin.left, width - margin.right])
    .padding(0.28);

  const y = d3.scaleLinear()
    .domain([
      Math.min(0, d3.min(grouped, d => d.Profit) || 0),
      d3.max(grouped, d => d.Profit) || 1
    ])
    .nice()
    .range([height - margin.bottom, margin.top]);

  const color = d => d.Profit >= 0 ? COLORS.teal : COLORS.coral;

  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .attr("class", "axis")
    .call(d3.axisBottom(x))
    .selectAll("text")
    .attr("transform", "rotate(-35)")
    .style("text-anchor", "end");

  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickFormat(money));

  svg.selectAll(".bar")
    .data(grouped)
    .enter()
    .append("rect")
    .attr("class", "bar")
    .attr("x", d => x(d.key))
    .attr("width", x.bandwidth())
    .attr("y", y(0))
    .attr("height", 0)
    .attr("fill", d => selectedValue === d.key ? COLORS.gold : color(d))
    .on("click", (event, d) => {
      selectedValue = selectedValue === d.key ? null : d.key;
      updateDashboard();
    })
    .on("mousemove", (event, d) => {
      showTooltip(event, `
        <b>${currentGroup}: ${d.key}</b><br>
        Sales: ${money(d.Sales)}<br>
        Profit: ${money(d.Profit)}<br>
        Click to select
      `);
    })
    .on("mouseleave", hideTooltip)
    .transition()
    .duration(800)
    .attr("y", d => y(Math.max(0, d.Profit)))
    .attr("height", d => Math.abs(y(d.Profit) - y(0)));
}

function drawScatterPlot(dataset) {
  const svg = d3.select("#scatterPlot");
  svg.selectAll("*").remove();

  const width = svg.node().clientWidth;
  const height = 390;
  const margin = { top: 25, right: 30, bottom: 60, left: 85 };

  const sample = dataset.length > 1200
    ? d3.shuffle([...dataset]).slice(0, 1200)
    : dataset;

  const x = d3.scaleLinear()
    .domain([0, d3.max(sample, d => d.Discount) || 1])
    .nice()
    .range([margin.left, width - margin.right]);

  const y = d3.scaleLinear()
    .domain(d3.extent(sample, d => d.Profit))
    .nice()
    .range([height - margin.bottom, margin.top]);

  const r = d3.scaleSqrt()
    .domain([0, d3.max(sample, d => d.Sales) || 1])
    .range([3, 16]);

  const color = d3.scaleOrdinal()
    .domain(["Furniture", "Office Supplies", "Technology"])
    .range([COLORS.navy, COLORS.blue, COLORS.teal]);

  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .attr("class", "axis")
    .call(d3.axisBottom(x).tickFormat(percent));

  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickFormat(money));

  svg.append("text")
    .attr("x", width / 2)
    .attr("y", height - 15)
    .attr("text-anchor", "middle")
    .attr("fill", COLORS.navy)
    .text("Discount");

  svg.append("text")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", 22)
    .attr("text-anchor", "middle")
    .attr("fill", COLORS.navy)
    .text("Profit");

  svg.selectAll(".circle")
    .data(sample)
    .enter()
    .append("circle")
    .attr("class", "circle")
    .attr("cx", d => x(d.Discount))
    .attr("cy", d => y(d.Profit))
    .attr("r", 0)
    .attr("fill", d => color(d.Category))
    .on("mousemove", (event, d) => {
      showTooltip(event, `
        <b>${d["Product Name"]}</b><br>
        Category: ${d.Category}<br>
        Region: ${d.Region}<br>
        State: ${d.State}<br>
        Sales: ${money(d.Sales)}<br>
        Profit: ${money(d.Profit)}<br>
        Discount: ${percent(d.Discount)}
      `);
    })
    .on("mouseleave", hideTooltip)
    .transition()
    .duration(700)
    .attr("r", d => r(d.Sales));
}

function drawMap(dataset) {
  const svg = d3.select("#mapChart");
  svg.selectAll("*").remove();

  if (!usMap) return;

  const width = svg.node().clientWidth;
  const height = 390;

  const states = topojson.feature(usMap, usMap.objects.states).features;

  const stateStats = d3.rollup(
    dataset,
    v => ({
      Sales: d3.sum(v, d => d.Sales),
      Profit: d3.sum(v, d => d.Profit)
    }),
    d => d.State
  );

  const salesById = new Map();

  stateStats.forEach((value, stateName) => {
    const id = stateNameToId[stateName];
    if (id) salesById.set(id, { stateName, ...value });
  });

  const maxSales = d3.max(Array.from(salesById.values()), d => d.Sales) || 1;

  const color = d3.scaleSequential()
    .domain([0, maxSales])
    .interpolator(d3.interpolatePuBuGn);

  const projection = d3.geoAlbersUsa()
    .fitSize([width, height], topojson.feature(usMap, usMap.objects.states));

  const path = d3.geoPath(projection);

  svg.append("g")
    .selectAll("path")
    .data(states)
    .enter()
    .append("path")
    .attr("class", "state")
    .attr("d", path)
    .attr("fill", d => {
      const stats = salesById.get(d.id);
      return stats ? color(stats.Sales) : COLORS.lightGrey;
    })
    .attr("stroke", "#ffffff")
    .attr("stroke-width", 0.7)
    .on("mousemove", (event, d) => {
      const stats = salesById.get(d.id);

      if (stats) {
        showTooltip(event, `
          <b>${stats.stateName}</b><br>
          Sales: ${money(stats.Sales)}<br>
          Profit: ${money(stats.Profit)}
        `);
      } else {
        showTooltip(event, `<b>No data available</b>`);
      }
    })
    .on("mouseleave", hideTooltip)
    .style("opacity", 0)
    .transition()
    .duration(800)
    .style("opacity", 1);
}

function drawTreemap(dataset) {
  const svg = d3.select("#treemap");
  svg.selectAll("*").remove();

  const width = svg.node().clientWidth;
  const height = 390;

  const hierarchyData = {
    name: "Superstore",
    children: Array.from(
      d3.group(dataset, d => d.Category),
      ([category, rows]) => ({
        name: category,
        children: Array.from(
          d3.rollup(rows, v => d3.sum(v, d => d.Sales), d => d["Sub-Category"]),
          ([sub, sales]) => ({ name: sub, value: sales, category })
        )
      })
    )
  };

  const root = d3.hierarchy(hierarchyData)
    .sum(d => d.value)
    .sort((a, b) => b.value - a.value);

  d3.treemap()
    .size([width, height])
    .padding(3)(root);

  const color = d3.scaleOrdinal()
    .domain(["Furniture", "Office Supplies", "Technology"])
    .range([COLORS.navy, COLORS.blue, COLORS.teal]);

  const nodes = svg.selectAll("g")
    .data(root.leaves())
    .enter()
    .append("g")
    .attr("class", "treemap-node")
    .attr("transform", d => `translate(${d.x0},${d.y0})`)
    .on("click", (event, d) => {
      currentGroup = "Sub-Category";
      selectedValue = selectedValue === d.data.name ? null : d.data.name;
      updateDashboard();
    })
    .on("mousemove", (event, d) => {
      showTooltip(event, `
        <b>${d.data.name}</b><br>
        Category: ${d.data.category}<br>
        Sales: ${money(d.value)}<br>
        Click to drill down
      `);
    })
    .on("mouseleave", hideTooltip);

  nodes.append("rect")
    .attr("width", 0)
    .attr("height", 0)
    .attr("fill", d => color(d.data.category))
    .attr("opacity", 0.9)
    .transition()
    .duration(800)
    .attr("width", d => d.x1 - d.x0)
    .attr("height", d => d.y1 - d.y0);

  nodes.append("text")
    .attr("x", 7)
    .attr("y", 20)
    .attr("fill", "white")
    .attr("font-size", "12px")
    .attr("font-weight", "600")
    .text(d => d.data.name)
    .each(function(d) {
      const boxWidth = d.x1 - d.x0;
      if (this.getComputedTextLength() > boxWidth - 12) {
        d3.select(this).text("");
      }
    });
}

function drawLineChart(dataset) {
  const svg = d3.select("#lineChart");
  svg.selectAll("*").remove();

  const width = svg.node().clientWidth;
  const height = 390;
  const margin = { top: 25, right: 30, bottom: 60, left: 85 };

  const monthly = Array.from(
    d3.rollup(
      dataset,
      v => d3.sum(v, d => d.Sales),
      d => d3.timeMonth(d.OrderDate)
    ),
    ([date, sales]) => ({ date, sales })
  ).sort((a, b) => a.date - b.date);

  const x = d3.scaleTime()
    .domain(d3.extent(monthly, d => d.date))
    .range([margin.left, width - margin.right]);

  const y = d3.scaleLinear()
    .domain([0, d3.max(monthly, d => d.sales) || 1])
    .nice()
    .range([height - margin.bottom, margin.top]);

  const line = d3.line()
    .x(d => x(d.date))
    .y(d => y(d.sales))
    .curve(d3.curveMonotoneX);

  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .attr("class", "axis")
    .call(d3.axisBottom(x).ticks(6));

  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickFormat(money));

  const path = svg.append("path")
    .datum(monthly)
    .attr("fill", "none")
    .attr("stroke", COLORS.blue)
    .attr("stroke-width", 3)
    .attr("d", line);

  const totalLength = path.node().getTotalLength();

  path
    .attr("stroke-dasharray", totalLength)
    .attr("stroke-dashoffset", totalLength)
    .transition()
    .duration(1000)
    .attr("stroke-dashoffset", 0);

  svg.selectAll(".point")
    .data(monthly)
    .enter()
    .append("circle")
    .attr("cx", d => x(d.date))
    .attr("cy", d => y(d.sales))
    .attr("r", 0)
    .attr("fill", COLORS.gold)
    .on("mousemove", (event, d) => {
      showTooltip(event, `
        <b>${d3.timeFormat("%B %Y")(d.date)}</b><br>
        Sales: ${money(d.sales)}
      `);
    })
    .on("mouseleave", hideTooltip)
    .transition()
    .duration(900)
    .attr("r", 4);
}

function updateInsights(dataset) {
  if (dataset.length === 0) {
    d3.select("#insightText").html("No records match the selected filters.");
    return;
  }

  const categoryProfit = Array.from(
    d3.rollup(dataset, v => d3.sum(v, d => d.Profit), d => d.Category),
    ([category, profit]) => ({ category, profit })
  ).sort((a, b) => d3.descending(a.profit, b.profit));

  const regionProfit = Array.from(
    d3.rollup(dataset, v => d3.sum(v, d => d.Profit), d => d.Region),
    ([region, profit]) => ({ region, profit })
  ).sort((a, b) => d3.descending(a.profit, b.profit));

  const avgDiscount = d3.mean(dataset, d => d.Discount) || 0;
  const totalProfit = d3.sum(dataset, d => d.Profit);

  const bestCategory = categoryProfit[0];
  const worstCategory = categoryProfit[categoryProfit.length - 1];
  const bestRegion = regionProfit[0];

  d3.select("#insightText").html(`
    <p>
      The current selection contains <b>${dataset.length.toLocaleString()}</b> records.
      Total profit is <b>${money(totalProfit)}</b> with an average discount of
      <b>${percent(avgDiscount)}</b>.
    </p>
    <p>
      The strongest category is <b>${bestCategory.category}</b>, while
      <b>${worstCategory.category}</b> has the weakest profit performance.
      The most profitable region in this view is <b>${bestRegion.region}</b>.
    </p>
    <p>
      Higher discounts in the scatter plot often connect with lower or negative profit.
    </p>
  `);
}

function showTooltip(event, html) {
  tooltip
    .style("display", "block")
    .style("left", event.pageX + 15 + "px")
    .style("top", event.pageY + 15 + "px")
    .html(html);
}

function hideTooltip() {
  tooltip.style("display", "none");
}