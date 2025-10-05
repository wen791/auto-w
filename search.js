const axios = require('axios');

exports.handler = async function(event, context) {
    // 处理CORS
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 200,
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type',
                'Access-Control-Allow-Methods': 'POST, OPTIONS'
            },
            body: ''
        };
    }

    if (event.httpMethod !== 'POST') {
        return {
            statusCode: 405,
            body: JSON.stringify({ error: 'Method not allowed' })
        };
    }

    try {
        const { query, category, year, sortBy = 'relevance' } = JSON.parse(event.body);
        
        if (!query || query.trim() === '') {
            return {
                statusCode: 400,
                headers: {
                    'Access-Control-Allow-Origin': '*',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    success: false,
                    error: '搜索关键词不能为空'
                })
            };
        }
        
        // 构建arXiv API查询
        let searchQuery = query;
        if (category) {
            searchQuery += ` AND cat:${category}`;
        }
        
        const arxivUrl = `http://export.arxiv.org/api/query`;
        const params = {
            search_query: searchQuery,
            start: 0,
            max_results: 20, // 增加结果数量
            sortBy: sortBy,
            sortOrder: 'descending'
        };

        console.log('搜索参数:', { searchQuery, params });

        const response = await axios.get(arxivUrl, { 
            params,
            timeout: 10000 // 10秒超时
        });
        
        const papers = parseArxivResponse(response.data);

        // 年份筛选
        let filteredPapers = papers;
        if (year) {
            filteredPapers = papers.filter(paper => paper.year === year.toString());
        }

        console.log(`找到 ${papers.length} 篇论文，筛选后 ${filteredPapers.length} 篇`);

        return {
            statusCode: 200,
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                success: true,
                papers: filteredPapers,
                count: filteredPapers.length
            })
        };

    } catch (error) {
        console.error('搜索错误:', error);
        
        let errorMessage = '搜索服务暂时不可用';
        if (error.code === 'ECONNABORTED') {
            errorMessage = '搜索请求超时，请稍后重试';
        } else if (error.response) {
            errorMessage = `arXiv API错误: ${error.response.status}`;
        }
        
        return {
            statusCode: 500,
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                success: false,
                error: errorMessage
            })
        };
    }
};

function parseArxivResponse(xmlData) {
    try {
        const entries = xmlData.split('<entry>').slice(1);
        
        return entries.map(entry => {
            try {
                const getValue = (tag) => {
                    const match = entry.match(new RegExp(`<${tag}>(.*?)</${tag}>`, 's'));
                    return match ? match[1].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() : '';
                };

                const getId = () => {
                    const idMatch = entry.match(/<id>(.*?)<\/id>/s);
                    return idMatch ? idMatch[1].split('/').pop() : '';
                };

                const getAuthors = () => {
                    const authorMatches = entry.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/gs) || [];
                    return authorMatches.map(author => {
                        const nameMatch = author.match(/<name>([\s\S]*?)<\/name>/s);
                        return nameMatch ? nameMatch[1].trim() : '';
                    }).filter(name => name);
                };

                const getCategory = () => {
                    const categoryMatch = entry.match(/<category[^>]*term="([^"]*)"/);
                    return categoryMatch ? categoryMatch[1] : '';
                };

                const getYear = () => {
                    const published = getValue('published');
                    return published ? published.substring(0, 4) : '';
                };

                const id = getId();
                if (!id) return null;

                return {
                    id: id,
                    title: getValue('title'),
                    authors: getAuthors(),
                    abstract: getValue('summary'),
                    category: getCategory(),
                    year: getYear(),
                    pdf_url: `https://arxiv.org/pdf/${id}.pdf`,
                    published: getValue('published')
                };
            } catch (e) {
                console.error('解析论文条目错误:', e);
                return null;
            }
        }).filter(paper => paper !== null); // 过滤掉无效条目
        
    } catch (error) {
        console.error('解析arXiv响应错误:', error);
        return [];
    }
}