<template>
	<view class="app-shell">
		<view class="frame">
			<!-- 顶栏 -->
			<view class="topbar">
				<view class="topbar-l">
					<input class="topbar-title-input" v-model="entry.title" placeholder="给今天起个标题"
						@input="onTitle" />
					<text class="topbar-sub">{{ dateLabel }}</text>
				</view>
				<view class="topbar-r">
					<text class="save-state" :class="{ 'is-err': saveErr }">{{ saveText }}</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y :refresher-enabled="true" @refresherrefresh="onRefresh">
				<!-- 逾期提醒条 -->
				<view v-if="overdueList.length" class="notice is-warn">
					<text class="notice-text">{{ overdueList.length }} 个改进项逾期了</text>
					<text class="notice-action" @click="goImprovements">去看看</text>
				</view>

				<!-- 心情 -->
				<view class="block" data-accent="mood">
					<view class="block-head">
						<text class="block-title">今天的心情</text>
						<text class="block-note">{{ moodNote }}</text>
					</view>
					<view class="mood-grid">
						<view v-for="m in MOOD_SCORES" :key="m.score" class="mood-cell"
							:class="{ 'is-on': entry.mood.score === m.score }"
							@click="pickMood(m.score)">
							<text class="mood-emoji">{{ m.emoji }}</text>
						</view>
					</view>
					<view class="mood-tags">
						<view v-for="t in MOOD_TAGS" :key="t" class="chip"
							:class="{ 'is-on': entry.mood.tags.includes(t) }"
							@click="toggleMoodTag(t)">
							<text>{{ t }}</text>
						</view>
					</view>
				</view>

				<!-- 开心的事 -->
				<view class="block" data-accent="happy">
					<view class="block-head">
						<text class="block-title">开心的事</text>
						<text class="block-note">{{ entry.happy.length }} 条</text>
					</view>
					<view v-for="(t, i) in entry.happy" :key="i" class="item-row">
						<text class="item-bullet">·</text>
						<input class="item-input" v-model="entry.happy[i]" :placeholder="promptFor('happy', i)"
							@input="onContent" />
						<text class="item-del" @click="removeItem('happy', i)">✕</text>
					</view>
					<view class="add-btn" @click="addItem('happy')">添加一条</view>
					<text class="hint" v-if="entry.happy.length === 0">{{ promptFor('happy', 0) }}</text>
				</view>

				<!-- 不开心的事 -->
				<view class="block" data-accent="unhappy">
					<view class="block-head">
						<text class="block-title">不开心的事</text>
						<text class="block-note">{{ entry.unhappy.length }} 条</text>
					</view>
					<view v-for="(t, i) in entry.unhappy" :key="i" class="item-row">
						<text class="item-bullet">·</text>
						<input class="item-input" v-model="entry.unhappy[i]" :placeholder="promptFor('unhappy', i)"
							@input="onContent" />
						<text class="item-del" @click="removeItem('unhappy', i)">✕</text>
					</view>
					<view class="add-btn" @click="addItem('unhappy')">添加一条</view>
					<text class="hint" v-if="entry.unhappy.length === 0">{{ promptFor('unhappy', 0) }}</text>
				</view>

				<!-- 反思 -->
				<view class="block" data-accent="reflect">
					<view class="block-head">
						<text class="block-title">反思</text>
						<text class="block-note" @click="nextPrompt('reflection')">换一题 ↻</text>
					</view>
					<textarea class="textarea" v-model="entry.reflection" :placeholder="promptFor('reflection', promptIdx.reflection)"
						@input="onContent" />
					<text class="hint">写一句就够：今天最让你在意的是什么？</text>
				</view>

				<!-- 改进 -->
				<view class="block" data-accent="improve">
					<view class="block-head">
						<text class="block-title">改进</text>
						<text class="block-note">{{ improveNote }}</text>
					</view>
					<view v-for="(imp, i) in entry.improvements" :key="i" class="imp-row">
						<view class="imp-check" @click="toggleImpDone(i)">{{ imp.status === 'done' ? '✓' : '' }}</view>
						<input class="imp-content" v-model="imp.content" :placeholder="promptFor('improvement', i)"
							@input="onContent" />
						<view class="imp-meta">
							<picker mode="selector" :range="IMP_STATUS" :value="impIdx[i] || 0"
								@change="onImpStatus(i, $event)">
								<view class="imp-status">{{ STATUS_LABEL[imp.status] }}</view>
							</picker>
							<picker mode="date" :value="imp.dueDate || ''" @change="onImpDue(i, $event)">
								<view class="imp-due" :class="{ 'is-overdue': isOverdue(imp) }">
									{{ imp.dueDate ? imp.dueDate.slice(5) : '截止' }}
								</view>
							</picker>
							<text class="item-del" @click="removeImp(i)">✕</text>
						</view>
					</view>
					<view class="add-btn" @click="addImp">添加改进项</view>
					<text class="hint">设了截止日期，改进看板就会按时间排序、把逾期的标红提醒你。</text>
				</view>

				<!-- 收获 -->
				<view class="block" data-accent="gain">
					<view class="block-head">
						<text class="block-title">收获</text>
						<text class="block-note">{{ entry.gains.length }} 条</text>
					</view>
					<view v-for="(t, i) in entry.gains" :key="i" class="item-row">
						<text class="item-bullet">·</text>
						<input class="item-input" v-model="entry.gains[i]" :placeholder="promptFor('gains', i)"
							@input="onContent" />
						<text class="item-del" @click="removeItem('gains', i)">✕</text>
					</view>
					<view class="add-btn" @click="addItem('gains')">添加一条</view>
					<text class="hint" v-if="entry.gains.length === 0">{{ promptFor('gains', 0) }}</text>
				</view>

				<!-- 标签 -->
				<view class="block" data-accent="plain">
					<view class="block-head">
						<text class="block-title">标签</text>
						<text class="block-note">{{ entry.tags.length }} 个 · 最多 20 个</text>
					</view>
					<view class="mood-tags">
						<view v-for="t in allTags" :key="t.name" class="chip"
							:class="{ 'is-on': entry.tags.includes(t.label) }"
							@click="toggleTag(t)">
							<text class="chip-emoji">{{ t.emoji }}</text>
							<text>{{ t.name }}</text>
						</view>
					</view>
				</view>

				<!-- 附件 -->
				<view class="block" data-accent="plain">
					<view class="block-head">
						<text class="block-title">附件</text>
						<text class="block-note">{{ (entry.attachments || []).length }} / 9 张</text>
					</view>
					<view class="attach-strip">
						<view v-for="a in attachViews" :key="a.id" class="attach-cell">
							<image class="attach-img" :src="a.dataUrl" mode="aspectFill" />
							<view class="attach-del" @click="removeAttachment(a.id)">✕</view>
						</view>
						<view v-if="(entry.attachments || []).length < 9" class="attach-add" @click="addAttachments">
							<text class="attach-add-ico">🖼</text>
							<text>图片</text>
						</view>
					</view>
					<text class="attach-note">单张 ≤5MB · 压缩后存到服务器，换设备也带得走</text>
				</view>

				<!-- 完成 -->
				<view class="complete-row">
					<button class="btn btn-accent btn-block" :class="{ 'is-done': entry.completed }"
						@click="toggleComplete">
						{{ entry.completed ? '今天已完成 · 继续补充' : '完成今日复盘' }}
					</button>
					<text class="complete-foot">已自动保存 · 今日 {{ entry.wordCount || 0 }} 字</text>
				</view>

				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>

		<!-- 底部标签栏 -->
		<view class="tabbar">
			<view v-for="t in TABS" :key="t.id" class="tabbar-item" :class="{ 'is-on': t.id === tab }"
				@click="go(t)">
				<text class="ico">{{ t.icon }}</text>
				<text>{{ t.label }}</text>
			</view>
		</view>

		<toast-host />
	</view>
</template>

<script>
import {
	MOOD_SCORES, MOOD_TAGS, PROMPTS, computeStreak, defaultTitle, promptFor,
} from '../../utils/analytics.js';
import { DEFAULT_TAG_EMOJI } from '../../utils/analytics.js';
import { formatTag, tagEmoji, tagName } from '../../utils/tags.js';
import {
	deleteAttachment, getAttachment, getEntryByDate, getSettings, newEntry, putAttachment, putEntry,
} from '../../utils/store.js';
import { chooseImages, compressImage, MAX_ATTACHMENTS } from '../../utils/image.js';
import { todayStr, uid } from '../../utils/util.js';
import { toast } from '../../utils/toast.js';

/** 今日页 —— 对应 002 的 js/views/today.js（五分区 + 改进项 + 完成） */
export default {
	data() {
		return {
			entry: newEntry(),
			saveText: '',
			saveErr: false,
			tab: 'today',
			attachViews: [],
			promptIdx: { reflection: 0, happy: 0, unhappy: 0, gains: 0, improvement: 0 },
			impIdx: {},
			MOOD_SCORES,
			MOOD_TAGS,
			MOOD_LABEL: { 5: '很好', 4: '不错', 3: '一般', 2: '低落', 1: '很差' },
			IMP_STATUS: ['待改进', '进行中', '已改进'],
			STATUS_LABEL: { todo: '待改进', doing: '进行中', done: '已改进' },
			TABS: [
				{ id: 'today', label: '今日', icon: '📅', url: '/pages/today/today' },
				{ id: 'calendar', label: '日历', icon: '📆', url: '/pages/calendar/calendar' },
				{ id: 'insights', label: '回顾', icon: '📊', url: '/pages/insights/insights' },
				{ id: 'settings', label: '我的', icon: '⚙️', url: '/pages/settings/settings' },
			],
		};
	},
	computed: {
		dateLabel() {
			const d = new Date();
			return `${d.getMonth() + 1}月${d.getDate()}日`;
		},
		/* 区块右侧的说明文字 —— 与 002 的 today.js 逐字一致 */
		moodNote() {
			const sc = this.entry.mood.score;
			return typeof sc === 'number' ? `已选 ${sc} 分 · ${this.MOOD_LABEL[sc]}` : '还没选';
		},
		improveNote() {
			const list = this.entry.improvements || [];
			if (!list.length) return '还没有';
			const open = list.filter(i => i.status !== 'done').length;
			return `${list.length} 项${open ? ` · 另 ${open} 项待跟进` : ''}`;
		},
		allTags() {
			const names = Object.keys(DEFAULT_TAG_EMOJI);
			return names.map(n => ({ name: n, emoji: DEFAULT_TAG_EMOJI[n], label: DEFAULT_TAG_EMOJI[n] + n }));
		},
		overdueList() {
			const today = todayStr();
			return (this.entry.improvements || []).filter(
				i => i.status !== 'done' && i.dueDate && i.dueDate < today
			);
		},
	},
	async onLoad(query) {
		await this.load(query && query.date ? query.date : todayStr());
	},
	methods: {
		async load(date) {
			this.date = date;
			const found = await getEntryByDate(date).catch(() => null);
			this.entry = found || newEntry(date);
			if (!found) {
				this.entry.title = defaultTitle(date);
			}
			await this.loadAttachViews();
		},
		onRefresh() {
			this.load(this.date || todayStr());
		},
		go(t) {
			uni.reLaunch({ url: t.url });
		},
		goImprovements() {
			uni.reLaunch({ url: '/pages/improvements/improvements' });
		},

		/* —— 心情 —— */
		pickMood(score) {
			this.entry.mood.score = this.entry.mood.score === score ? undefined : score;
			this.onContent();
		},
		toggleMoodTag(t) {
			const arr = this.entry.mood.tags;
			const i = arr.indexOf(t);
			if (i >= 0) arr.splice(i, 1); else arr.push(t);
			this.onContent();
		},

		/* —— 条目列表（开心/不开心/收获） —— */
		addItem(key) {
			this.entry[key].push('');
			this.onContent();
		},
		removeItem(key, i) {
			this.entry[key].splice(i, 1);
			this.onContent();
		},

		/* —— 改进项 —— */
		addImp() {
			this.entry.improvements.push({
				id: uid(), content: '', status: 'todo', dueDate: null,
				doneDate: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
			});
			this.onContent();
		},
		removeImp(i) {
			this.entry.improvements.splice(i, 1);
			this.onContent();
		},
		toggleImpDone(i) {
			const imp = this.entry.improvements[i];
			imp.status = imp.status === 'done' ? 'todo' : 'done';
			imp.doneDate = imp.status === 'done' ? new Date().toISOString() : null;
			this.onContent();
		},
		onImpStatus(i, e) {
			const v = Number(e.detail.value || 0);
			this.impIdx[i] = v;
			const imp = this.entry.improvements[i];
			imp.status = ['todo', 'doing', 'done'][v] || 'todo';
			imp.doneDate = imp.status === 'done' ? (imp.doneDate || new Date().toISOString()) : null;
			this.onContent();
		},
		onImpDue(i, e) {
			this.entry.improvements[i].dueDate = e.detail.value || null;
			this.onContent();
		},
		isOverdue(imp) {
			return imp.status !== 'done' && imp.dueDate && imp.dueDate < todayStr();
		},

		/* —— 标签 —— */
		toggleTag(t) {
			const arr = this.entry.tags;
			const i = arr.indexOf(t.label);
			if (i >= 0) arr.splice(i, 1); else arr.push(t.label);
			this.onContent();
		},

		nextPrompt(section) {
			const list = PROMPTS[section] || [];
			if (!list.length) return;
			this.promptIdx[section] = (this.promptIdx[section] + 1) % list.length;
		},
		promptFor(section, i) {
			return promptFor(section, i || this.promptIdx[section] || 0);
		},

		/* —— 附件 —— */
		async addAttachments() {
			const room = MAX_ATTACHMENTS - (this.entry.attachments || []).length;
			if (room <= 0) {
				toast(`最多 ${MAX_ATTACHMENTS} 张图片`);
				return;
			}
			const picked = await chooseImages(Math.min(MAX_ATTACHMENTS, room));
			if (!picked.length) return;   // 用户取消
			let added = 0;
			for (const p of picked) {
				try {
					const img = await compressImage(p.path);
					const id = uid();
					// 附件表对 entry_id 有外键 —— 日记行必须先在服务端落盘
					await this.save();
					await putAttachment(id, img.dataUrl, {
						entry_id: this.entry.id, mime: img.mime, width: img.width, height: img.height,
					});
					this.entry.attachments.push({
						id,
						mime: img.mime,
						size: img.size,
						width: img.width,
						height: img.height,
						createdAt: new Date().toISOString(),
					});
					added++;
				} catch (e) {
					toast('这张图片没能加上：' + (e.message || '格式不支持'), 'warn');
				}
			}
			if (!added) return;
			await this.save();
			await this.loadAttachViews();
			toast(`已添加 ${added} 张图片`);
		},
		async removeAttachment(id) {
			this.entry.attachments = (this.entry.attachments || []).filter(x => x.id !== id);
			try {
				await deleteAttachment(id);
			} catch (e) {
				toast(e.message || '删除失败', 'warn');
			}
			await this.save();
			await this.loadAttachViews();
		},
		async loadAttachViews() {
			const ids = (this.entry.attachments || []).map(a => a.id);
			const views = [];
			for (const id of ids) {
				try {
					const rec = await getAttachment(id);
					if (rec && rec.dataUrl) views.push({ id, dataUrl: rec.dataUrl });
				} catch (e) {
					// 单张取不到不影响其它
				}
			}
			this.attachViews = views;
		},

		/* —— 保存 —— */
		onTitle() { this.scheduleSave(); },
		onContent() { this.scheduleSave(); },
		scheduleSave() {
			this.saveText = '保存中…';
			this.saveErr = false;
			clearTimeout(this._t);
			this._t = setTimeout(() => this.save(), 600);
		},
		async save() {
			try {
				const { countWords } = await import('../../utils/store.js');
				this.entry.wordCount = countWords(this.entry);
				this.entry.updatedAt = new Date().toISOString();
				await putEntry(this.entry);
				this.saveText = '已保存 ✓ ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
				this.saveErr = false;
			} catch (e) {
				this.saveText = '保存失败';
				this.saveErr = true;
				toast(e.message || '内容没有保存成功，请立即导出备份', 'warn');
			}
		},
		async toggleComplete() {
			if (!this.entry.completed) {
				const hasMood = typeof this.entry.mood.score === 'number';
				const hasReflection = !!(this.entry.reflection || '').trim();
				const hasContent = (this.entry.happy.length + this.entry.unhappy.length + this.entry.gains.length) > 0;
				if (!(hasMood && hasReflection && hasContent)) {
					const missing = [];
					if (!hasMood) missing.push('选一下今天的心情');
					if (!hasReflection) missing.push('写一句反思');
					if (!hasContent) missing.push('记一件开心或不开心的事');
					toast('还差：' + missing.join('、') + '（内容已保存，可以之后再补）');
					return;
				}
			}
			this.entry.completed = !this.entry.completed;
			this.entry.completedAt = this.entry.completed ? new Date().toISOString() : null;
			await this.save();
			if (this.entry.completed) toast('今天已收好 ✓');
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.topbar-title-input {
	font-size: $fs-xl;
	font-weight: 600;
	color: $ink;
	flex: 1;
	min-width: 0;
	height: 60rpx;
}

/* 心情 */
.mood-grid { display: flex; gap: $sp-2; margin-bottom: $sp-3; }
.mood-cell {
	flex: 1;
	height: 88rpx;
	border-radius: $radius;
	background: $field;
	display: flex;
	align-items: center;
	justify-content: center;
}
.mood-cell.is-on { background: $field-3; }
.mood-emoji { font-size: 40rpx; }
.mood-tags { display: flex; flex-wrap: wrap; gap: $sp-1; }

/* 条目列表 */
.item-row { display: flex; align-items: center; gap: $sp-2; margin-bottom: $sp-2; }
.item-bullet { color: $ink-3; font-size: $fs-base; flex: none; }
.item-input {
	flex: 1;
	min-height: 72rpx;
	padding: 0 $sp-3;
	background: $field;
	border-radius: $radius;
	font-size: $fs-base;
	color: $ink;
}
.item-del {
	flex: none;
	width: 48rpx;
	text-align: center;
	color: $ink-4;
	font-size: $fs-sm;
}
.add-btn {
	display: inline-block;
	margin-top: $sp-1;
	padding: 12rpx 24rpx;
	border-radius: $radius-pill;
	background: $field-2;
	color: $purple-deep;
	font-size: $fs-sm;
}

/* 改进项 */
.imp-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: $sp-2;
	margin-bottom: $sp-2;
}
.imp-check {
	width: 44rpx;
	height: 44rpx;
	flex: none;
	border-radius: 50%;
	background: $field;
	color: $good;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: $fs-sm;
}
.imp-content {
	flex: 1;
	min-width: 200rpx;
	min-height: 72rpx;
	padding: 0 $sp-3;
	background: $field;
	border-radius: $radius;
	font-size: $fs-base;
	color: $ink;
}
.imp-meta { display: flex; align-items: center; gap: $sp-2; flex: none; }
.imp-status {
	padding: 6rpx 16rpx;
	border-radius: $radius-pill;
	background: $field-2;
	color: $ink-2;
	font-size: $fs-xs;
}
.imp-due {
	padding: 6rpx 16rpx;
	border-radius: $radius-pill;
	background: $field-2;
	color: $ink-3;
	font-size: $fs-xs;
}
.imp-due.is-overdue { background: $banner-bg; color: $banner-ink; }

/* 完成 */
.complete-row { margin-top: $sp-4; }
.complete-foot {
	display: block;
	text-align: center;
	margin-top: $sp-2;
	font-size: $fs-xs;
	color: $ink-3;
}
.btn.is-done { background: $good; }
.notice-text { flex: 1; }
</style>
