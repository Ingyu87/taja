import { session } from '@/lib/session';
import { NextResponse } from 'next/server';
import { portalAI } from '../../../lib/portal';
import { validateText } from '@/lib/profanityFilter';

// API Key 확인
const API_KEY = process.env.PORTAL_USAGE_TOKEN;

export async function POST(request: Request) {
    if(!await session())return NextResponse.json({success:false,error:'다시 로그인해 주세요.'},{status:401});
    if (!API_KEY) {
        return NextResponse.json(
            { success: false, error: 'AI Key가 설정되지 않았습니다.' },
            { status: 500 }
        );
    }

    try {
        const body = await request.json();
        const { keywords } = body;

        if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
            return NextResponse.json(
                { success: false, error: '단어 목록이 제공되지 않았습니다.' },
                { status: 400 }
            );
        }

        // 입력된 키워드 검증
        const keywordsText = keywords.join(' ');
        const validation = validateText(keywordsText);
        if (!validation.isValid) {
            return NextResponse.json(
                { success: false, error: validation.message || '부적절한 내용이 포함되어 있습니다.' },
                { status: 400 }
            );
        }

        // AI 초기화



        // 프롬프트 구성
        const prompt = `
        다음 단어들을 모두 포함하여 초등학생이 읽기 좋은 재미있고 교훈적인 짧은 동화를 만들어주세요.
        
        단어 목록: ${keywords.join(', ')}
        
        조건:
        1. 300자 내외로 짧게 작성해주세요.
        2. 이모지는 사용하지 말고 순수한 한글 텍스트로만 작성해주세요.
        3. ** (별표), _ (언더스코어) 같은 마크다운 문법을 절대 사용하지 마세요.
        4. 아이들이 이해하기 쉬운 쉬운 단어를 사용해주세요.
        5. 제목 없이 바로 이야기 내용만 적어주세요.
        6. 존댓말(해요체)을 사용해주세요.
        
        🚨 매우 중요 - 절대 금지사항:
        - 욕설, 비속어, 폭언은 절대 사용하지 마세요.
        - 폭력적이거나 무서운 내용은 포함하지 마세요.
        - 차별적이거나 부적절한 표현은 사용하지 마세요.
        - 초등학생에게 부적절한 모든 내용을 배제해주세요.
        - 긍정적이고 교육적인 내용으로만 작성해주세요.
        `;

        // 스토리 생성
        const {text}:{text:string} = await portalAI({prompt, max:2400});

        // 🔥 생성된 스토리 검증 (AI가 부적절한 내용을 생성할 수 있음)
        const storyValidation = validateText(text);
        if (!storyValidation.isValid) {
            console.error("AI 생성 실패");
            return NextResponse.json(
                { success: false, error: '적절하지 않은 이야기가 생성되었습니다. 다른 키워드로 다시 시도해주세요.' },
                { status: 400 }
            );
        }

        return NextResponse.json({ success: true, story: text });

    } catch (error: any) {
        console.error("AI 생성 실패");
        return NextResponse.json(
            { success: false, error: '스토리 생성 중 오류가 발생했습니다. (' + (error.message || 'Unknown') + ')' },
            { status: 500 }
        );
    }
}
