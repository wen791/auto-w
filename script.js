class PaperSearchEngine {
    constructor() {
        this.searchInput = document.getElementById('searchInput');
        this.searchBtn = document.getElementById('searchBtn');
        this.results = document.getElementById('results');
        this.resultsList = document.getElementById('resultsList');
        this.loading = document.getElementById('loading');
        this.noResults = document.getElementById('noResults');
        this.resultsCount = document.getElementById('resultsCount');
        
        this.currentPapers = [];
        
        this.initEventListeners();
    }
    
    initEventListeners() {
        this.searchBtn.addEventListener('click', () => this.performSearch());
        this.searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.performSearch();
        });
        
        // 筛选条件变化时自动搜索
        document.getElementById('categoryFilter').addEventListener('change', () => {
            if (this.currentPapers.length > 0) {
                this.performSearch();
            }
        });
        
        document.getElementById('yearFilter').addEventListener('change', () => {
            if (this.currentPapers.length > 0) {
                this.performSearch();
            }
        });
        
        document.getElementById('sortBy').addEventListener('change', () => {
            if (this.currentPapers.length > 0) {
                this.performSearch();
            }
        });
    }
    
    async performSearch() {
        const query = this.searchInput.value.trim();
        if (!query) {
            alert('请输入搜索关键词');
            return;
        }
        
        const category = document.getElementById('categoryFilter').value;
        const year = document.getElementById('yearFilter').value;
        const sortBy = document.getElementById('sortBy').value;
        
        this.showLoading();
        this.hideResults();
        this.hideNoResults();
        
        try {
            const response = await fetch('/.netlify/functions/search', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    query: query,
                    category: category,
                    year: year,
                    sortBy: sortBy
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.currentPapers = data.papers;
                this.displayResults(data.papers);
            } else {
                throw new Error(data.error || '搜索失败');
            }
            
        } catch (error) {
            console.error('搜索错误:', error);
            this.showError('搜索失败，请稍后重试');
        } finally {
            this.hideLoading();
        }
    }
    
    displayResults(papers) {
        this.resultsList.innerHTML = '';
        
        if (papers.length === 0) {
            this.showNoResults();
            return;
        }
        
        // 更新结果计数
        this.resultsCount.textContent = `找到 ${papers.length} 篇论文`;
        
        papers.forEach(paper => {
            const paperElement = this.createPaperElement(paper);
            this.resultsList.appendChild(paperElement);
        });
        
        this.showResults();
    }
    
    createPaperElement(paper) {
        const div = document.createElement('div');
        div.className = 'paper-item';
        
        // 格式化作者列表，如果太长则截断
        let authorsDisplay = paper.authors.join(', ');
        if (authorsDisplay.length > 100) {
            authorsDisplay = authorsDisplay.substring(0, 100) + '...';
        }
        
        // 格式化摘要，如果太长则截断
        let abstractDisplay = paper.abstract;
        if (abstractDisplay.length > 300) {
            abstractDisplay = abstractDisplay.substring(0, 300) + '...';
        }
        
        div.innerHTML = `
            <div class="paper-title">${this.escapeHtml(paper.title)}</div>
            <div class="paper-authors">${this.escapeHtml(authorsDisplay)}</div>
            <div class="paper-abstract">${this.escapeHtml(abstractDisplay)}</div>
            <div class="paper-meta">
                <div class="paper-info">
                    <span class="paper-category">${paper.category}</span>
                    <span class="paper-year">${paper.year}</span>
                    <span class="paper-date">${this.formatDate(paper.published)}</span>
                </div>
                <div class="paper-actions">
                    <button class="view-details-btn" onclick="paperEngine.viewDetails('${paper.id}')">
                        查看详情
                    </button>
                    <button class="download-btn" onclick="paperEngine.downloadPaper('${paper.id}')">
                        下载PDF
                    </button>
                </div>
            </div>
        `;
        
        return div;
    }
    
    viewDetails(paperId) {
        const paper = this.currentPapers.find(p => p.id === paperId);
        if (paper) {
            // 在新标签页打开arXiv页面
            window.open(`https://arxiv.org/abs/${paperId}`, '_blank');
        }
    }
    
    downloadPaper(paperId) {
        try {
            const paper = this.currentPapers.find(p => p.id === paperId);
            if (paper && paper.pdf_url) {
                window.open(paper.pdf_url, '_blank');
            } else {
                alert('无法找到论文PDF链接');
            }
        } catch (error) {
            console.error('下载错误:', error);
            alert('下载失败');
        }
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    formatDate(dateString) {
        if (!dateString) return '';
        try {
            const date = new Date(dateString);
            return date.toLocaleDateString('zh-CN');
        } catch (e) {
            return dateString;
        }
    }
    
    showError(message) {
        alert(message);
    }
    
    showLoading() {
        this.loading.classList.remove('hidden');
    }
    
    hideLoading() {
        this.loading.classList.add('hidden');
    }
    
    showResults() {
        this.results.classList.remove('hidden');
        this.noResults.classList.add('hidden');
    }
    
    hideResults() {
        this.results.classList.add('hidden');
    }
    
    showNoResults() {
        this.noResults.classList.remove('hidden');
        this.results.classList.add('hidden');
    }
    
    hideNoResults() {
        this.noResults.classList.add('hidden');
    }
}

// 初始化搜索引擎
const paperEngine = new PaperSearchEngine();