<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="icon-btn" @click="back">‹</text>
					<text class="topbar-title">{{ entry.title || entry.date }}</text>
				</view>
				<view class="topbar-r">
					<text class="icon-btn" @click="edit">✎</text>
					<text class="icon-btn is-danger" @click="del">🗑</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y v-if="entry.id">
				<view class="chart-card">
					<view class="chart-head">
						<view>
							<text class="chart-title">{{ entry.date }}</text>
							<text class="chart-sub">{{ moodText }} · {{ entry.wordCount || 0 }} 字</text>
						</view>
					</view>
					<view v-if="entry.mood && entry.mood.tags && entry.mood.tags.length" class="mood-tags">
						<view v-for="t in entry.mood.tags" :key="t" class="chip"><text>{{ t }}</text></view>
					</view>
				</view>

				<view class="block" data-accent="happy">
					<view class="block-head"><text class="block-title">开心的事</text></view>
					<view v-for="(t, i) in entry.happy" :key="i" class="item-row">
						<text class="item-bullet">·</text><text class="item-text">{{ t }}</text>
					</view>
					<text class="hint" v-if="!entry.happy.length">没有</text>
				</view>

				<view class="block" data-accent="unhappy">
					<view class="block-head"><text class="block-title">不开心的事</text></view>
					<view v-for="(t, i) in entry.unhappy" :key="i" class="item-row">
						<text class="item-bullet">·</text><text class="item-text">{{ t }}</text>
					</view>
					<text class="hint" v-if="!entry.unhappy.length">没有</text>
				</view>

				<view class="block" data-accent="reflect">
					<view class="block-head"><text class="block-title">反思</text></view>
					<text class="reflect-text">{{ entry.reflection || '（空）' }}</text>
				</view>

				<view class="block" data-accent="improve">
					<view class="block-head"><text class="block-title">改进</text></view>
					<view v-for="(imp, i) in entry.improvements" :key="i" class="imp-line">
						<text class="imp-mark" :class="{ 'is-done': imp.status === 'done' }">
							{{ imp.status === 'done' ? '✓' : '○' }}
						</text>
						<text class="imp-text" :class="{ 'is-done': imp.status === 'done' }">{{ imp.content }}</text>
						<text class="imp-due" v-if="imp.dueDate">{{ imp.dueDate.slice(5) }}</text>
					</view>
					<text class="hint" v-if="!entry.improvements.length">没有</text>
				</view>

				<view class="block" data-accent="gain">
					<view class="block-head"><text class="block-title">收获</text></view>
					<view v-for="(t, i) in entry.gains" :key="i" class="item-row">
						<text class="item-bullet">·</text><text class="item-text">{{ t }}</text>
					</view>
					<text class="hint" v-if="!entry.gains.length">没有</text>
				</view>

				<view class="block" data-accent="plain">
					<view class="block-head"><text class="block-title">标签</text></view>
					<view class="mood-tags">
						<view v-for="t in entry.tags" :key="t" class="chip"><text>{{ t }}</text></view>
					</view>
					<text class="hint" v-if="!entry.tags.length">没有</text>
				</view>
				<view class="block" data-accent="plain" v-if="attachViews.length">
					<view class="block-head"><text class="block-title">附件</text></view>
					<view class="attach-strip">
						<view v-for="a in attachViews" :key="a.id" class="attach-cell">
							<image class="attach-img" :src="a.dataUrl" mode="aspectFill" />
						</view>
					</view>
				</view>

				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>
		<toast-host />
	</view>
</template>

<script>
import { getEntry, getAttachment, hardDelete } from '../../utils/store.js';
import { confirm, toast } from '../../utils/toast.js';

/** 日记详情页 —— 对应 002 的 js/views/entry.js */
export default {
	data() {
		return {
			entry: { id: '', happy: [], unhappy: [], gains: [], improvements: [], tags: [], mood: { tags: [] } },
			attachViews: [],
		};
	},
	computed: {
		moodText() {
			const sc = this.entry.mood && this.entry.mood.score;
			return sc ? `心情 ${sc}/5` : '没记心情';
		},
	},
	async onLoad(query) {
		this.id = query && query.id;
		if (this.id) {
			const e = await getEntry(this.id).catch(() => null);
			if (e) {
				this.entry = e;
				await this.loadAttachViews();
			}
		}
	},
	methods: {
		async loadAttachViews() {
			const ids = (this.entry.attachments || []).map(a => a.id);
			const views = [];
			for (const id of ids) {
				try {
					const rec = await getAttachment(id);
					if (rec && rec.dataUrl) views.push({ id, dataUrl: rec.dataUrl });
				} catch (e) {
					// 取不到就跳过这一张
				}
			}
			this.attachViews = views;
		},
		back() { uni.navigateBack({ delta: 1, fail: () => uni.reLaunch({ url: '/pages/today/today' }) }); },
		edit() { uni.reLaunch({ url: '/pages/today/today?date=' + this.entry.date }); },
		async del() {
			const ok = await confirm({
				title: '删除这篇日记？',
				message: '会放进回收站，30 天后彻底清除。',
				confirmLabel: '删除',
				danger: true,
			});
			if (!ok) return;
			try {
				const { softDelete } = await import('../../utils/store.js');
				await softDelete(this.id);
				toast('已放进回收站');
				uni.reLaunch({ url: '/pages/trash/trash' });
			} catch (e) {
				toast(e.message || '删除失败', 'warn');
			}
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.item-row { display: flex; gap: $sp-2; margin-bottom: $sp-2; }
.item-bullet { color: $ink-3; flex: none; }
.item-text { flex: 1; font-size: $fs-base; color: $ink-2; line-height: 1.7; }
.reflect-text { font-size: $fs-base; color: $ink-2; line-height: 1.8; }
.imp-line { display: flex; align-items: baseline; gap: $sp-2; margin-bottom: $sp-2; }
.imp-mark { color: $ink-4; flex: none; }
.imp-text { flex: 1; font-size: $fs-base; color: $ink-2; }
.imp-text.is-done { text-decoration: line-through; color: $ink-4; }
.imp-due { font-size: $fs-xs; color: $ink-4; flex: none; }
.mood-tags { display: flex; flex-wrap: wrap; gap: $sp-1; }
</style>
