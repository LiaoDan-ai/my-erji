<template>
	<view class="chart-wrap">
		<canvas
			:id="cid"
			:type="type"
			class="chart-canvas"
			:style="{ height: height + 'px' }"
			@touchstart="onTouch"
			@touchmove="onTouch"
			@touchend="onTouch"
		></canvas>
		<view v-if="!hasData" class="chart-empty">{{ emptyText }}</view>
	</view>
</template>

<script>
/**
 * 折线图（canvas 版）
 * 对应 002 的 js/core/charts.js 的 lineChart()。
 *
 * 跨端差异：002 用 SVG，跨端统一用 canvas 绘制
 * （nvue 与小程序都不支持直接操作 DOM SVG）。
 */
export default {
	name: 'line-chart',
	props: {
		points: { type: Array, default: () => [] },
		yMin: { type: Number, default: 1 },
		yMax: { type: Number, default: 5 },
		yStep: { type: Number, default: 1 },
		height: { type: Number, default: 210 },
		emptyText: { type: String, default: '这段时间还没有记录' },
		color: { type: String, default: '#C0803C' },
		gridColor: { type: String, default: '#EFE4D4' },
		axisColor: { type: String, default: '#CBBBA7' },
		inkColor: { type: String, default: '#A3907B' },
	},
	data() {
		return { cid: 'lc' + Math.random().toString(36).slice(2, 9) };
	},
	computed: {
		hasData() {
			return this.points.some(p => p.value !== null && p.value !== undefined);
		},
	},
	mounted() {
		this.$nextTick(() => this.draw());
	},
	watch: {
		points() { this.$nextTick(() => this.draw()); },
	},
	methods: {
		onTouch(e) {
			// 触点提示：找到最近的点
			if (!this.hasData) return;
			const t = e.touches && e.touches[0];
			if (!t) return;
			const box = this.$refs ? null : null;
			const info = uni.createSelectorQuery().in(this).select('#' + this.cid).boundingClientRect();
			info.exec((res) => {
				const rect = res && res[0];
				if (!rect) return;
				const w = rect.width || 320;
				const pad = { l: 12, r: 12, t: 20, b: 28 };
				const plotW = w - pad.l - pad.r;
				const rel = (t.clientX - rect.left - pad.l) / plotW;
				const idx = Math.round(rel * (this.points.length - 1));
				const p = this.points[idx];
				if (p) this.active = idx;
				this.draw();
			});
		},
		draw() {
			const ctx = uni.createCanvasContext(this.cid, this);
			const w = this.width();
			const h = this.height;
			ctx.clearRect(0, 0, w, h);

			if (!this.hasData) return;

			const pad = { l: 12, r: 12, t: 20, b: 28 };
			const plotW = w - pad.l - pad.r;
			const plotH = h - pad.t - pad.b;
			const pts = this.points;
			const yMin = this.yMin;
			const yMax = this.yMax === this.yMin ? this.yMin + 1 : this.yMax;

			const x = (i) => pad.l + (pts.length === 1 ? plotW / 2 : (i / (pts.length - 1)) * plotW);
			const y = (v) => pad.t + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

			// 网格
			ctx.setStrokeStyle(this.gridColor);
			ctx.setLineWidth(1);
			for (let v = yMin; v <= yMax; v += this.yStep) {
				const yy = Math.round(y(v)) + 0.5;
				ctx.beginPath();
				ctx.moveTo(pad.l, yy);
				ctx.lineTo(w - pad.r, yy);
				ctx.stroke();
			}

			// 基线
			ctx.setStrokeStyle(this.axisColor);
			ctx.beginPath();
			const by = Math.round(pad.t + plotH) + 0.5;
			ctx.moveTo(pad.l, by);
			ctx.lineTo(w - pad.r, by);
			ctx.stroke();

			// X 轴刻度（抽稀，避免标签相撞）
			const maxLabels = Math.max(2, Math.floor(plotW / 46));
			const stepX = Math.max(1, Math.ceil(pts.length / maxLabels));
			ctx.setFillStyle(this.inkColor);
			ctx.setFontSize(10);
			pts.forEach((p, i) => {
				if (i % stepX !== 0 && i !== pts.length - 1) return;
				const label = this.xLabel(p);
				const tw = ctx.measureText ? ctx.measureText(label).width : label.length * 6;
				let lx = x(i) - tw / 2;
				lx = Math.max(2, Math.min(lx, w - tw - 2));
				ctx.fillText(label, lx, h - 8);
			});

			// 折线（缺失日断开，不插值）
			ctx.setStrokeStyle(this.color);
			ctx.setLineWidth(2);
			ctx.setLineJoin('round');
			ctx.setLineCap('round');
			ctx.beginPath();
			let started = false;
			pts.forEach((p, i) => {
				if (p.value === null || p.value === undefined) { started = false; return; }
				const px = x(i), py = y(p.value);
				if (started) ctx.lineTo(px, py); else ctx.moveTo(px, py);
				started = true;
			});
			ctx.stroke();

			// 数据点：2px 同色底描边（与背景同色的环，避免叠压看不清）
			pts.forEach((p, i) => {
				if (p.value === null || p.value === undefined) return;
				const px = x(i), py = y(p.value);
				ctx.setFillStyle(this.color);
				ctx.beginPath();
				ctx.arc(px, py, 4.5, 0, Math.PI * 2);
				ctx.fill();
				ctx.setStrokeStyle('#FFFFFF');
				ctx.setLineWidth(2);
				ctx.stroke();
			});

			// 直接标注：只标端点与极值
			const lastIdx = [...pts.keys()].reverse().find(i => pts[i].value !== null);
			let maxIdx = -1, maxVal = -Infinity;
			pts.forEach((p, i) => { if (p.value !== null && p.value > maxVal) { maxVal = p.value; maxIdx = i; } });
			const labelled = new Set();
			const addLabel = (idx) => {
				if (idx < 0 || labelled.has(idx)) return;
				const p = pts[idx];
				if (!p || p.value === null) return;
				labelled.add(idx);
				const text = this.format(p.value);
				const tw = ctx.measureText ? ctx.measureText(text).width : text.length * 6;
				let lx = x(idx) - tw / 2;
				lx = Math.max(2, Math.min(lx, w - tw - 2));
				const ly = Math.max(11, y(p.value) - 9);
				ctx.setFillStyle(this.inkColor);
				ctx.setFontSize(10);
				ctx.fillText(text, lx, ly);
			};
			addLabel(lastIdx);
			addLabel(maxIdx);

			ctx.draw();
		},
		width() {
			// 用系统信息估算宽度（rpx → px 在 canvas 上下文里已是 px）
			const info = uni.getSystemInfoSync();
			const screenW = info.windowWidth || 375;
			const parentW = (this.$parent && this.$parent.$el && this.$parent.$el.clientWidth) || screenW;
			return Math.max(240, Math.floor(Math.min(parentW, screenW) - 32));
		},
		xLabel(p) {
			return p.label || String(p.date || '').slice(5).replace('-', '/');
		},
		format(v) {
			return Number.isInteger(v) ? String(v) : Number(v).toFixed(1);
		},
	},
};
</script>

<style lang="scss" scoped>
.chart-wrap { position: relative; width: 100%; }
.chart-canvas { width: 100%; }
.chart-empty {
	position: absolute;
	left: 0; right: 0; top: 50%;
	transform: translateY(-50%);
	text-align: center;
	color: $ink-3;
	font-size: $fs-sm;
}
</style>
