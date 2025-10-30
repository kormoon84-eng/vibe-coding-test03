// Firebase 모듈 가져오기 (window에서)
let db, collection, addDoc, getDocs, updateDoc, deleteDoc, doc, onSnapshot, query, orderBy;

// Firebase 초기화 대기
function waitForFirebase() {
    return new Promise((resolve) => {
        const checkFirebase = setInterval(() => {
            if (window.firebaseDB && window.firebaseModules) {
                db = window.firebaseDB;
                const modules = window.firebaseModules;
                collection = modules.collection;
                addDoc = modules.addDoc;
                getDocs = modules.getDocs;
                updateDoc = modules.updateDoc;
                deleteDoc = modules.deleteDoc;
                doc = modules.doc;
                onSnapshot = modules.onSnapshot;
                query = modules.query;
                orderBy = modules.orderBy;
                clearInterval(checkFirebase);
                resolve();
            }
        }, 100);
    });
}

// DOM 요소 가져오기
const todoInput = document.getElementById('todoInput');
const addBtn = document.getElementById('addBtn');
const todoList = document.getElementById('todoList');
const filterBtns = document.querySelectorAll('.filter-btn');
const totalCount = document.getElementById('totalCount');
const completedCount = document.getElementById('completedCount');
const activeCount = document.getElementById('activeCount');

// 상태 관리
let todos = [];
let currentFilter = 'all';

// 초기화
async function init() {
    await waitForFirebase();
    loadTodosFromFirestore();
}

// Firestore에서 실시간으로 데이터 불러오기
function loadTodosFromFirestore() {
    const todosCollection = collection(db, 'todos');
    const q = query(todosCollection, orderBy('createdAt', 'desc'));

    // 실시간 리스너 설정
    onSnapshot(q, (snapshot) => {
        todos = [];
        snapshot.forEach((doc) => {
            todos.push({
                firestoreId: doc.id,
                id: doc.data().id,
                text: doc.data().text,
                completed: doc.data().completed,
                createdAt: doc.data().createdAt
            });
        });
        renderTodos();
        updateStats();
    });
}

// 할일 추가
async function addTodo() {
    const text = todoInput.value.trim();

    if (text === '') {
        alert('할일을 입력해주세요!');
        return;
    }

    const newTodo = {
        id: Date.now(),
        text: text,
        completed: false,
        createdAt: new Date().toISOString()
    };

    try {
        await addDoc(collection(db, 'todos'), newTodo);
        todoInput.value = '';
    } catch (error) {
        console.error('할일 추가 오류:', error);
        alert('할일 추가에 실패했습니다.');
    }
}

// 할일 삭제
async function deleteTodo(firestoreId) {
    if (confirm('정말 삭제하시겠습니까?')) {
        try {
            await deleteDoc(doc(db, 'todos', firestoreId));
        } catch (error) {
            console.error('할일 삭제 오류:', error);
            alert('할일 삭제에 실패했습니다.');
        }
    }
}

// 할일 완료/미완료 토글
async function toggleTodo(firestoreId) {
    const todo = todos.find(t => t.firestoreId === firestoreId);
    if (!todo) return;

    try {
        await updateDoc(doc(db, 'todos', firestoreId), {
            completed: !todo.completed
        });
    } catch (error) {
        console.error('할일 업데이트 오류:', error);
        alert('할일 업데이트에 실패했습니다.');
    }
}

// 할일 수정 시작
function startEdit(firestoreId) {
    const todoItem = document.querySelector(`[data-firestore-id="${firestoreId}"]`);
    const todoText = todoItem.querySelector('.todo-text');
    const editInput = todoItem.querySelector('.edit-input');
    const editBtn = todoItem.querySelector('.edit-btn');
    const deleteBtn = todoItem.querySelector('.delete-btn');
    const saveBtn = todoItem.querySelector('.save-btn');
    const cancelBtn = todoItem.querySelector('.cancel-btn');

    // 현재 텍스트를 입력 필드에 설정
    const currentTodo = todos.find(todo => todo.firestoreId === firestoreId);
    editInput.value = currentTodo.text;

    // UI 변경
    todoText.classList.add('editing');
    editInput.classList.add('active');
    editBtn.style.display = 'none';
    deleteBtn.style.display = 'none';
    saveBtn.style.display = 'inline-block';
    cancelBtn.style.display = 'inline-block';

    editInput.focus();
}

// 할일 수정 저장
async function saveEdit(firestoreId) {
    const todoItem = document.querySelector(`[data-firestore-id="${firestoreId}"]`);
    const editInput = todoItem.querySelector('.edit-input');
    const newText = editInput.value.trim();

    if (newText === '') {
        alert('할일을 입력해주세요!');
        return;
    }

    try {
        await updateDoc(doc(db, 'todos', firestoreId), {
            text: newText
        });
    } catch (error) {
        console.error('할일 수정 오류:', error);
        alert('할일 수정에 실패했습니다.');
    }
}

// 할일 수정 취소
function cancelEdit(firestoreId) {
    renderTodos();
}

// 필터링된 할일 가져오기
function getFilteredTodos() {
    switch (currentFilter) {
        case 'active':
            return todos.filter(todo => !todo.completed);
        case 'completed':
            return todos.filter(todo => todo.completed);
        default:
            return todos;
    }
}

// 할일 목록 렌더링
function renderTodos() {
    const filteredTodos = getFilteredTodos();

    if (filteredTodos.length === 0) {
        todoList.innerHTML = '<li class="empty-message">할일이 없습니다.</li>';
        return;
    }

    todoList.innerHTML = filteredTodos.map(todo => `
        <li class="todo-item ${todo.completed ? 'completed' : ''}" data-firestore-id="${todo.firestoreId}">
            <input
                type="checkbox"
                class="todo-checkbox"
                ${todo.completed ? 'checked' : ''}
                onchange="toggleTodo('${todo.firestoreId}')"
            >
            <span class="todo-text">${escapeHtml(todo.text)}</span>
            <input type="text" class="edit-input" value="${escapeHtml(todo.text)}">
            <div class="todo-buttons">
                <button class="edit-btn" onclick="startEdit('${todo.firestoreId}')">수정</button>
                <button class="delete-btn" onclick="deleteTodo('${todo.firestoreId}')">삭제</button>
                <button class="save-btn" style="display: none;" onclick="saveEdit('${todo.firestoreId}')">저장</button>
                <button class="cancel-btn" style="display: none;" onclick="cancelEdit('${todo.firestoreId}')">취소</button>
            </div>
        </li>
    `).join('');
}

// HTML 이스케이프 (XSS 방지)
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 통계 업데이트
function updateStats() {
    const total = todos.length;
    const completed = todos.filter(todo => todo.completed).length;
    const active = total - completed;

    totalCount.textContent = total;
    completedCount.textContent = completed;
    activeCount.textContent = active;
}

// 필터 변경
function setFilter(filter) {
    currentFilter = filter;

    // 필터 버튼 활성화 상태 변경
    filterBtns.forEach(btn => {
        if (btn.dataset.filter === filter) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    renderTodos();
}

// 이벤트 리스너 등록
addBtn.addEventListener('click', addTodo);

todoInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        addTodo();
    }
});

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        setFilter(btn.dataset.filter);
    });
});

// 수정 입력 필드에서 Enter 키 처리
todoList.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('edit-input')) {
        const todoItem = e.target.closest('.todo-item');
        const firestoreId = todoItem.dataset.firestoreId;
        saveEdit(firestoreId);
    }
});

// 함수를 전역으로 노출 (HTML onclick에서 사용)
window.addTodo = addTodo;
window.deleteTodo = deleteTodo;
window.toggleTodo = toggleTodo;
window.startEdit = startEdit;
window.saveEdit = saveEdit;
window.cancelEdit = cancelEdit;

// 앱 초기화
init();
